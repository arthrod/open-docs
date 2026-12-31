/**
 * Every editor page this site serves, in the order it registers them. An editor can be listed in
 * `server/registry.ts` as "planned" before its folder is imported here.
 */
import type { EditorShell } from "../server/router.ts";
import canvasEditor from "./canvas-editor/shell.ts";
import citeCheck from "./cite-check/shell.ts";
import docxodus from "./docxodus/shell.ts";
import superdoc from "./superdoc/shell.ts";
import plate from "./plate/shell.ts";
import docen from "./docen/shell.ts";
import eigenpal from "./eigenpal/shell.ts";
import folio from "./folio/shell.ts";
import wordcraft from "./wordcraft/shell.ts";
import reactDocx from "./react-docx/shell.ts";
import univer from "./univer/shell.ts";
import opendoc from "./opendoc/shell.ts";
import betteroffice from "./betteroffice/shell.ts";
import onlyoffice from "./onlyoffice/shell.ts";
import genoffice from "./genoffice/shell.ts";
import officeOpen from "./office-open/shell.ts";
import fidusWriter from "./fidus-writer/shell.ts";
import docsPlus from "./docs-plus/shell.ts";
import wordOnline from "./word-online/shell.ts";
import googleViewer from "./google-viewer/shell.ts";
import apryse from "./apryse/shell.ts";
import nutrient from "./nutrient/shell.ts";

export const shells: EditorShell[] = [
  canvasEditor,
  citeCheck,
  docxodus,
  superdoc,
  plate,
  docen,
  eigenpal,
  folio,
  wordcraft,
  reactDocx,
  univer,
  opendoc,
  betteroffice,
  onlyoffice,
  genoffice,
  officeOpen,
  fidusWriter,
  docsPlus,
  wordOnline,
  googleViewer,
  apryse,
  nutrient,
];
