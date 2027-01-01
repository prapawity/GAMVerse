import { TENNIS_GRAVITY_MPS2 } from "@gammyverse/shared";
const EXTRAPOLATION_MAX_S = 0.1;
const BALL_FLOOR_HEIGHT_M = 0.12;
type Ball = { position: { x: number; y: number; z: number }; velocity: { x: number; y: number; z: number }; atMs: number };
export function tennisDisplayPosition(ball: Ball, nowMs: number) {
 const seconds=Math.min(EXTRAPOLATION_MAX_S,Math.max(0,(nowMs-ball.atMs)/1000));
 return {x:ball.position.x+ball.velocity.x*seconds,y:Math.max(BALL_FLOOR_HEIGHT_M,ball.position.y+ball.velocity.y*seconds-TENNIS_GRAVITY_MPS2*seconds*seconds/2),z:ball.position.z+ball.velocity.z*seconds};
}
/** Floor intercept is a visual cue. The room alone decides the bounce and score. */
export function tennisLandingPosition(ball: Ball) {
 const vy=ball.velocity.y, heightM=Math.max(0,ball.position.y-BALL_FLOOR_HEIGHT_M);
 const seconds=(vy+Math.sqrt(vy*vy+2*TENNIS_GRAVITY_MPS2*heightM))/TENNIS_GRAVITY_MPS2;
 return {x:ball.position.x+ball.velocity.x*seconds,y:.09,z:ball.position.z+ball.velocity.z*seconds};
}
