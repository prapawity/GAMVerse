import { useState } from "react";
import { requestJson } from "../entry/plainRequest";
import { usePatientLoad } from "../entry/usePatientLoad";
import { Button } from "../kit";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { useDayWriter } from "../words/useDayWriter";
import { readableDate } from "./maintainerView";

type Pending = { username: string; requestedAt: string };

export function RecoveryQueue({ endpoint, version, open }: {
  endpoint: string; version: number; open(name: string): Promise<boolean>;
}) {
  const say = useWords(), write = useDayWriter();
  const [rows, setRows] = useState<Pending[]>([]);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const load = usePatientLoad(endpoint + ":" + version + ":" + refresh, async signal => {
    const result = await requestJson<{ requests: Pending[] }>(endpoint + "/api/maintainer/password-recovery-requests", {
      failure: say("maint.failed"), signal,
    });
    return result.requests;
  }, setRows, say("maint.failed"));
  const choose = async (name: string) => {
    setReading(true);
    try { setFailed(!await open(name)); }
    finally { setReading(false); }
  };
  return <div className="calm-part">
    <div className="calm-line">
      <strong>{say("pass.pending")} · {rows.length}</strong>
      <IconButton icon="turn" busy={reading || load.state.phase === "loading"} word={say("maint.readCurrent")} onPress={() => { setFailed(false); setRefresh(value => value + 1); }} />
    </div>
    {(failed || load.state.phase === "trouble") && <p role="alert">{say("maint.failed")}</p>}
    {rows.length > 0 && <div className="mw-actions">{rows.map(row =>
      <Button key={row.username} word={row.username} sub={readableDate(row.requestedAt, write.time, say)}
        busy={reading} onPress={() => void choose(row.username)} />
    )}</div>}
  </div>;
}
