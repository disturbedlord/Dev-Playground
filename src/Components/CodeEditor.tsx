/**
 * @file CodeEditor.tsx
 * @description Monaco JavaScript editor for editing a component's script.
 *
 * Updates the node's `code` directly in the DesignDoc via `onChange`; there is
 * no separate "Upload Code" button because SimulationEngine loads the latest
 * DesignDoc fresh whenever Run is clicked.
 */

import MonacoEditor, { type Monaco } from "@monaco-editor/react";
import { memo } from "react";

type CodeEditorProps = {
  code: string;
  readOnly: boolean;
  language?: "javascript" | "html";
  fontSize?: number;
  onChange: (nextCode: string) => void;
};

/**
 * Ambient TypeScript declarations for all globals injected into component
 * Web Workers (`ComponentWorker.ts`). Enables unknown-variable detection,
 * hover docs, and autocomplete without noisy strict-type errors on dynamic
 * message payloads.
 */
const SIMULATOR_GLOBALS_DTS = `
declare interface SimMessage {
  id: string;
  from: string;
  to: string;
  origin: string;
  isReply: boolean;
  path: string[];
  payload: any;
  replyTo?: string;
  error?: string;
}

declare interface TargetMeta {
  id: string;
  label: string;
  edgeLabel: string;
}

declare const LogLevel: {
  readonly Info: "Info";
  readonly Warning: "Warning";
  readonly Error: "Error";
};

/** Wait for the next incoming message delivered to this component. */
declare function Receive(): Promise<SimMessage>;

/** Send a payload along a connected edge and await the reply (default 10s timeout). */
declare function Send(to: string, payload: any, options?: { timeoutMs?: number }): Promise<any>;

/** Reply to the original sender of a received message along its reversed path. */
declare function Respond(request: SimMessage, payload: any): void;

/** Pass a received message to another connected component without waiting. */
declare function Forward(request: SimMessage, to: string): void;

/** Fire-and-forget send to a connected component (no reply expected). */
declare function Emit(to: string, payload: any): void;

/** Pause this component's async loop for the given milliseconds (scales with sim speed). */
declare function Sleep(ms: number): Promise<void>;

/** Write an entry to the Log Viewer. */
declare function Log(data: any, level?: "Info" | "Warning" | "Error"): void;

/** Display live Map/Object table, Array list, or text in this node's Live Data drawer. */
declare function SetView(data: any): void;

/** Dynamically import an npm package (via esm.sh) or full ESM URL. */
declare function Import(specifier: string): Promise<any>;

/** Return IDs of all currently alive downstream connected components. */
declare function Targets(): string[];

/** Return metadata ({ id, label, edgeLabel }) for all alive downstream components. */
declare function TargetInfo(): TargetMeta[];

/** Parameter values configured in this component's Config tab. */
declare const config: Record<string, any>;

/** Identity ({ id, label }) of this component. */
declare const self: { id: string; label: string } & typeof globalThis;

/** Legacy Engine facade exposing the same scripting helpers. */
declare const Engine: {
  Receive: typeof Receive;
  Send: typeof Send;
  Respond: typeof Respond;
  Forward: typeof Forward;
  Emit: typeof Emit;
  Sleep: typeof Sleep;
  Log: typeof Log;
  SetView: typeof SetView;
  Import: typeof Import;
  Targets: typeof Targets;
  TargetInfo: typeof TargetInfo;
};
`;

let monacoConfigured = false;

/**
 * Embedded Monaco editor configured with unknown-variable diagnostics,
 * simulator API autocomplete, and hover docs for JS component scripts.
 */
function CodeEditor({
  code,
  readOnly,
  language = "javascript",
  fontSize = 13,
  onChange,
}: CodeEditorProps) {
  const handleBeforeMount = (monaco: Monaco) => {
    if (monacoConfigured) return;
    monacoConfigured = true;

    monaco.editor.defineTheme("sketchTheme", {
      base: "vs",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#F8FAFC",
        "editor.lineHighlightBackground": "#EFF6FF",
        "editorGutter.background": "#F1F5F9",
      },
    });

    // Enable semantic JS checking (catches unknown variables like `foo`) while
    // keeping dynamic JS ergonomics (no implicit-any or strict-null nagging).
    const jsDefaults = monaco.languages.typescript.javascriptDefaults;
    jsDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      allowNonTsExtensions: true,
      allowJs: true,
      checkJs: true,
      noImplicitAny: false,
      strictNullChecks: false,
    });
    jsDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
      // Allow top-level `await` (1308, 1375, 1378) and top-level `return` (1108)
      // because component scripts execute inside an AsyncFunction body.
      diagnosticCodesToIgnore: [1308, 1375, 1378, 1108],
    });
    jsDefaults.addExtraLib(
      SIMULATOR_GLOBALS_DTS,
      "ts:filename/simulator-globals.d.ts",
    );
  };

  return (
    <div className="flex-1 min-h-0">
      <MonacoEditor
        height="100%"
        language={language}
        defaultValue={code}
        onChange={(val) => onChange(val ?? "")}
        theme="sketchTheme"
        beforeMount={handleBeforeMount}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize,
          wordWrap: "on",
          wordBasedSuggestions: "off",
          quickSuggestions: { other: true, comments: false, strings: false },
          parameterHints: { enabled: true },
        }}
      />
    </div>
  );
}

export default memo(CodeEditor);
