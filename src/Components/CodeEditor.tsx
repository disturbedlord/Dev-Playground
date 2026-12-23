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
  onChange: (nextCode: string) => void;
};

/**
 * Embedded Monaco editor configured for clean JS or HTML scripting without noisy popups.
 */
function CodeEditor({
  code,
  readOnly,
  language = "javascript",
  onChange,
}: CodeEditorProps) {
  const handleBeforeMount = (monaco: Monaco) => {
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
          fontSize: 13,
          wordWrap: "on",
          wordBasedSuggestions: "off",
          quickSuggestions: { other: false, comments: false, strings: false },
          parameterHints: { enabled: false },
        }}
      />
    </div>
  );
}

export default memo(CodeEditor);
