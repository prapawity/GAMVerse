use crate::{
    App,
    actor::{Command, Handle},
    admission::{self, Refusal, Window},
    config::office_id,
    database,
    line::{self, End, Line, Receiver},
    now_ms,
    room::{Input, Opening},
};
use axum::{
    extract::{
        State,
        ws::{CloseFrame, Message, WebSocket, WebSocketUpgrade},
    },
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use office_server::protocol::{CLIENT_FRAME_BYTES, decode_client, encode_server};
use serde_json::{Value, json};
use std::time::Duration;
use tokio::{
    sync::oneshot,
    time::{self, timeout},
};
use tokio_tungstenite::tungstenite::Error as WireError;

const FIRST_FRAME_TIMEOUT: Duration = Duration::from_secs(5);
const OPEN_TIMEOUT: Duration = Duration::from_secs(15);
const WRITE_TIMEOUT: Duration = Duration::from_secs(3);
const CLOSE_ANSWER_TIMEOUT: Duration = Duration::from_secs(1);
const MAX_MISSED_PINGS: u8 = 2;
const MALFORMED: End = (1002, "");
const TOO_LARGE: End = (1009, "");
const ERROR: End = (4002, "");

pub async fn upgrade(State(app): State<App>, headers: HeaderMap, ws: WebSocketUpgrade) -> Response {
    let Ok(permit) = app.sockets.clone().try_acquire_owned() else { return StatusCode::SERVICE_UNAVAILABLE.into_response() };
    if *app.stop.borrow() {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    ws.max_message_size(CLIENT_FRAME_BYTES).max_frame_size(CLIENT_FRAME_BYTES).on_upgrade(move |mut socket| async move {
        let _permit = permit;
        let mut stop = app.stop.clone();
        let end = tokio::select! {
            _ = stop.wait_for(|stop| *stop) => line::RESTART,
            end = serve(&app, &headers, &mut socket) => end,
        };
        if end != line::ABORT {
            let close = CloseFrame { code: end.0, reason: end.1.into() };
            if write(&mut socket, Message::Close(Some(close))).await {
                // Dropping a socket with unread input resets the line, and the peer never learns the close code.
                let _ = timeout(CLOSE_ANSWER_TIMEOUT, async { while let Some(Ok(_)) = socket.recv().await {} }).await;
            }
        }
    })
}

fn received(message: Option<Result<Message, axum::Error>>) -> Result<Message, End> {
    match message {
        Some(Ok(msg)) => Ok(msg),
        Some(Err(error)) => match error.into_inner().downcast_ref::<WireError>() {
            Some(WireError::Capacity(_)) => Err(TOO_LARGE),
            Some(WireError::Protocol(_) | WireError::Utf8(_)) => Err(MALFORMED),
            _ => Err(line::ABORT),
        },
        None => Err(line::ABORT),
    }
}

async fn write(socket: &mut WebSocket, message: Message) -> bool {
    if let Message::Binary(bytes) = &message {
        crate::metrics::frame(bytes);
    }
    matches!(timeout(WRITE_TIMEOUT, socket.send(message)).await, Ok(Ok(())))
}

async fn first(socket: &mut WebSocket) -> Result<Value, End> {
    loop {
        match received(socket.recv().await)? {
            Message::Ping(_) | Message::Pong(_) => continue,
            Message::Close(_) => return Err(line::ABORT),
            Message::Binary(bytes) => return decode_client(&bytes).filter(|v| matches!(v["type"].as_str(), Some("join" | "return"))).ok_or(MALFORMED),
            _ => return Err(MALFORMED),
        }
    }
}

async fn open(app: &App, headers: &HeaderMap, frame: Value, line: Line) -> Result<(Handle, String), Refusal> {
    let returning = frame["type"] == "return";
    if !returning
        && app.config.trust_proxy
        && let Some(address) = admission::forwarded(headers)
    {
        app.directory.check_address(address).await?;
    }
    let hash = admission::authenticate(headers, &app.config)?;
    let mut username = None;
    let room = if returning {
        app.directory.by_room(frame["roomId"].as_str().ok_or_else(Refusal::expired)?).await?
    } else {
        let id = frame["options"]["officeId"].as_str().and_then(office_id).ok_or_else(|| Refusal::access("Choose an office before joining."))?;
        let account = database::admission(app.pool.as_ref(), id, &hash).await?;
        username = Some(account.username.clone());
        app.directory.join(id, account.username).await?
    };
    let failure = || if returning { Refusal::expired() } else { Refusal::unavailable() };
    let (reply, rx) = oneshot::channel();
    room.controls.try_send(Command::Enter(Opening { username, hash, frame, line }, reply)).map_err(|_| failure())?;
    Ok((room, rx.await.map_err(|_| failure())??))
}

async fn serve(app: &App, headers: &HeaderMap, socket: &mut WebSocket) -> End {
    let frame = match timeout(FIRST_FRAME_TIMEOUT, first(socket)).await {
        Ok(Ok(frame)) => frame,
        Ok(Err(end)) => return end,
        Err(_) => return line::ABORT,
    };
    let returning = frame["type"] == "return";
    if !returning && !frame["options"]["officeId"].as_str().is_some_and(|id| app.config.enabled(id)) {
        return ERROR;
    }
    let (line, mut receiver) = Line::pair();
    let line_id = line.id;
    let pending = timeout(OPEN_TIMEOUT, open(app, headers, frame, line));
    tokio::pin!(pending);
    let answer = loop {
        tokio::select! {
            result = &mut pending => break result.unwrap_or_else(|_| {
                Err(if returning { Refusal::expired() } else { Refusal(503, "The office is still starting. Please try again.".into()) })
            }),
            next = socket.recv() => match received(next) {
                Ok(Message::Ping(_) | Message::Pong(_)) => continue,
                Ok(Message::Close(_)) => return line::ABORT,
                Ok(_) => return MALFORMED,
                Err(end) => return end,
            }
        }
    };
    let (room, session) = match answer {
        Err(Refusal(code, message)) => {
            if let Some(bytes) = encode_server(&json!({"type":"refused","code":code,"message":message})) {
                write(socket, Message::Binary(bytes.into())).await;
            }
            return if returning { (4015, "") } else { ERROR };
        }
        Ok(active) => active,
    };
    let mut rate = Window::default();
    let mut pings = 0;
    let period = Duration::from_millis(app.config.ping_ms);
    let mut heartbeat = time::interval_at(time::Instant::now() + period, period);
    heartbeat.set_missed_tick_behavior(time::MissedTickBehavior::Skip);
    loop {
        if let Some(end) = *receiver.close.borrow() {
            return end;
        }
        tokio::select! {
            _ = receiver.close.changed() => return terminal(&receiver),
            _ = heartbeat.tick() => {
                if pings >= MAX_MISSED_PINGS || !write(socket, Message::Ping(Default::default())).await {
                    return line::ABORT;
                }
                pings += 1;
            }
            data = receiver.packets.recv() => {
                let Some(packet) = data else { return terminal(&receiver) };
                if !write(socket, Message::Binary(packet.bytes)).await {
                    return line::ABORT;
                }
            }
            incoming = socket.recv() => {
                let data = match received(incoming) {
                    Ok(Message::Pong(_)) => {
                        pings = 0;
                        continue;
                    }
                    Ok(Message::Ping(_)) => continue,
                    Ok(Message::Binary(bytes)) => bytes,
                    Ok(Message::Close(frame)) => {
                        if let Some(f)=&frame {receiver.traffic.send_modify(|s|s.code=f.code);}
                        if frame.is_some_and(|f| f.code == 4000) {
                            receiver.consent();
                        }
                        return line::ABORT;
                    }
                    Err(end) => return end,
                    _ => return MALFORMED,
                };
                pings = 0;
                let Some(frame) = decode_client(&data) else { return MALFORMED };
                let now=now_ms();
                let accepted=rate.message(now);
                receiver.traffic.send_replace(rate.traffic(now,accepted));
                if !accepted {
                    return ERROR;
                }
                match frame["type"].as_str() {
                    Some("ping") => {
                        let Some(bytes) = encode_server(&json!({"type":"pong"})) else { return ERROR };
                        if !write(socket, Message::Binary(bytes.into())).await {
                            return line::ABORT;
                        }
                    }
                    Some("leave") => {
                        receiver.consent();
                        return (4000, "");
                    }
                    Some("event") => {
                        let input = Input { session: session.clone(), line_id, frame };
                        if room.inputs.try_send(input).is_err() {
                            return ERROR;
                        }
                    }
                    _ => return MALFORMED,
                }
            }
        }
    }
}

fn terminal(receiver: &Receiver) -> End {
    receiver.close.borrow().unwrap_or(line::ABORT)
}
