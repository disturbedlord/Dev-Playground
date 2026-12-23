/**
 * @file LogViewer.tsx
 * @description Bottom drawer table displaying live `LogEntry` records emitted
 * by component workers and the SimulationEngine during a run.
 */

import { Panel } from "@xyflow/react";
import { IoCloseOutline } from "react-icons/io5";
import type { LogEntry } from "../Types/protocol";
import { LogColors } from "./utils/ComponentUIConstants";

type LogViewerProps = {
  logs: LogEntry[];
  onClose: () => void;
  onClearLogs: () => void;
};

/**
 * Formats a log payload cleanly: strings are shown directly, while objects
 * are JSON-stringified.
 */
function formatLogData(data: unknown): string {
  if (typeof data === "string") return data;
  try {
    return JSON.stringify(data);
  } catch {
    return String(data);
  }
}

/**
 * Bottom-center Log Viewer panel.
 */
export function LogViewer({ logs, onClose, onClearLogs }: LogViewerProps) {
  return (
    <Panel
      position="bottom-center"
      className="w-full h-1/2 m-0! transform-none! left-0!"
    >
      <div className="bg-white w-full h-full rounded shadow-2xl p-3 mb-2 flex flex-col">
        <div className="flex flex-row justify-between items-center pb-2">
          <p className="font-bold text-sm text-slate-800">Log Viewer</p>
          <div className="flex flex-row justify-center items-center gap-4">
            <button
              type="button"
              className="  text-slate-600  hover:text-black cursor-pointer"
              onClick={onClearLogs}
            >
              <div className="rounded text-xs">Clear Logs</div>
            </button>
            <button
              type="button"
              className="cursor-pointer text-slate-600 hover:text-slate-900"
              onClick={onClose}
            >
              <IoCloseOutline size={25} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs text-black border-b border-slate-200">
                <th className="sm:w-1/12 w-28 font-semibold sticky border-r border-slate-200 top-0 z-10 bg-slate-50 p-2">
                  TYPE
                </th>
                <th className="sm:w-1/12 w-28 font-semibold sticky border-r border-slate-200 top-0 z-10 bg-slate-50 p-2">
                  TIMESTAMP
                </th>
                <th className="sm:w-2/12 w-32 font-semibold sticky border-r border-slate-200 top-0 z-10 bg-slate-50 p-2">
                  FROM
                </th>
                <th className="sm:w-8/12 sticky font-semibold border-r-0! border-slate-200 top-0 z-10 bg-slate-50 p-2">
                  MESSAGE
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length > 0 ? (
                logs.map((entry) => {
                  const badgeColor = LogColors[entry.level] ?? LogColors.Info;
                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-100/50 transition-colors text-xs border-b border-b-slate-200"
                    >
                      <td className="p-2 text-black border-r border-slate-200">
                        <span
                          className={`${badgeColor} inline-block px-3 py-0.5 rounded text-white font-semibold`}
                        >
                          {entry.level}
                        </span>
                      </td>
                      <td className="p-2 text-slate-600 border-r border-slate-200 whitespace-nowrap">
                        {entry.time}
                      </td>
                      <td className="p-2 text-slate-800 font-medium border-r border-slate-200 whitespace-nowrap">
                        {entry.from}
                      </td>
                      <td className="p-2 text-slate-800 font-mono break-all">
                        {formatLogData(entry.data)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="py-12">
                    <div className="w-full flex justify-center items-center text-xs text-gray-500">
                      No logs yet. Call Log(...) inside a component to view logs
                      here.
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}
