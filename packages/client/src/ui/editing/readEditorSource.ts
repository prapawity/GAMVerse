import { requestJson, type PlainRequest } from "../entry/plainRequest";
import { readOfficeLayoutKind, readRoomLayout, type OfficeLayoutKind, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { EDITOR_WORDS } from "./editorWords";

export type EditorPropsSource = { props: RoomLayoutProp[]; configVersion: number; layoutKind: OfficeLayoutKind };
export function readEditorProps(value: unknown): EditorPropsSource {
  const layoutKind = readOfficeLayoutKind(value);
  if (!layoutKind || !value || typeof value !== "object" || !("props" in value) || !Array.isArray(value.props)) throw new Error(EDITOR_WORDS.noAnswer);
  return { props: value.props, layoutKind, configVersion: "configVersion" in value && typeof value.configVersion === "number" ? value.configVersion : 1 };
}
/** Two independently versioned endpoints must still belong to one document. */
export function readEditorMap(value: unknown, propsValue: unknown): { layout: RoomLayout; version: number; propsVersion: number; desksVersion: number; layoutKind: OfficeLayoutKind } {
  const props = readEditorProps(propsValue);
  if (!value || typeof value !== "object" || !("config" in value)) throw new Error(EDITOR_WORDS.noAnswer);
  const layoutKind = readOfficeLayoutKind(value.config);
  if (!layoutKind || layoutKind !== props.layoutKind) throw new Error(EDITOR_WORDS.layoutChanged);
  const version = "configVersion" in value && typeof value.configVersion === "number" ? value.configVersion : 1;
  return { layout: { ...readRoomLayout(value.config), props: props.props }, layoutKind, propsVersion: props.configVersion,
    version, desksVersion: "desksVersion" in value && typeof value.desksVersion === "number" ? value.desksVersion : version };
}
export async function loadEditorMap(endpoint: string, officeId: string, options: Pick<PlainRequest, "fetcher" | "limitMs"> = {}) {
  const values = await Promise.all(["map", "props"].map(path => requestJson<unknown>(`${endpoint}/offices/${officeId}/${path}`, { failure: EDITOR_WORDS.noAnswer, ...options })));
  return readEditorMap(values[0], values[1]);
}
