/**
 * @file UI.test.tsx
 * @description React Testing Library component tests for TraceDrawer,
 * PacketInspector, LogViewer, and EdgeInspectorPopover.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider, type Edge } from "@xyflow/react";
import { describe, expect, it, vi } from "vitest";
import { EdgeInspectorPopover } from "../../Components/EdgeInspectorPopover";
import { LogViewer } from "../../Components/LogViewer";
import { PacketInspector } from "../../Components/PacketInspector";
import { TraceDrawer } from "../../Components/TraceDrawer";
import type { EdgeData } from "../../Types/design";
import { LogLevel, type LogEntry, type TraceRecord } from "../../Types/protocol";

function renderInFlow(ui: React.ReactElement) {
  return render(<ReactFlowProvider>{ui}</ReactFlowProvider>);
}

describe("TraceDrawer", () => {
  const traces: TraceRecord[] = [
    {
      traceId: "t-client",
      origin: "display_ui",
      label: "GET /users",
      status: "completed",
      startedAt: "10:00:00",
      hops: [],
      path: ["display_ui", "server"],
      latestPayload: { ok: true },
    },
    {
      traceId: "t-internal",
      origin: "server",
      label: "GET cache",
      status: "completed",
      startedAt: "10:00:01",
      hops: [],
      path: ["server", "redis"],
      latestPayload: { hit: true },
    },
  ];

  it("shows Client Requests expanded and Internal Requests collapsed by default", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    renderInFlow(
      <TraceDrawer
        traces={traces}
        clientOriginIds={new Set(["display_ui"])}
        onSelect={onSelect}
        onClear={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Client Requests (1)")).toBeInTheDocument();
    expect(screen.getByText("Internal Requests (1)")).toBeInTheDocument();
    expect(screen.getByText("GET /users")).toBeInTheDocument();
    expect(screen.queryByText("GET cache")).not.toBeInTheDocument();

    await user.click(screen.getByText("Internal Requests (1)"));
    expect(screen.getByText("GET cache")).toBeInTheDocument();

    await user.click(screen.getByText("GET /users"));
    expect(onSelect).toHaveBeenCalledWith("t-client");
  });
});

describe("PacketInspector", () => {
  const trace: TraceRecord = {
    traceId: "t-1",
    origin: "display_ui",
    label: "POST /order",
    status: "in-flight",
    startedAt: "10:00:00",
    hops: [
      {
        from: "display_ui",
        to: "server",
        isReply: false,
        time: "10:00:00",
        label: "POST /order",
        payload: { item: "Beanie" },
      },
      {
        from: "server",
        to: "display_ui",
        isReply: true,
        time: "10:00:01",
        label: "200 OK",
        payload: { orderId: 42 },
      },
    ],
    path: ["display_ui", "server"],
    latestPayload: { orderId: 42 },
  };

  it("renders collapsible Request & Response payloads and Drop Packet when in-flight", async () => {
    const user = userEvent.setup();
    const onDrop = vi.fn();

    renderInFlow(
      <PacketInspector trace={trace} onDrop={onDrop} onClose={vi.fn()} />,
    );

    expect(screen.getByText(/"item": "Beanie"/)).toBeInTheDocument();
    expect(screen.getByText(/"orderId": 42/)).toBeInTheDocument();

    // Collapse Request Payload section
    await user.click(screen.getByText("Request Payload"));
    expect(screen.queryByText(/"item": "Beanie"/)).not.toBeInTheDocument();

    // Drop Packet button works while in-flight
    await user.click(screen.getByText("Drop Packet"));
    expect(onDrop).toHaveBeenCalledWith("t-1");
  });
});

describe("LogViewer", () => {
  it("renders empty state and formats log entries cleanly", async () => {
    const user = userEvent.setup();
    const onClearLogs = vi.fn();

    const { rerender } = renderInFlow(
      <LogViewer logs={[]} onClose={vi.fn()} onClearLogs={onClearLogs} />,
    );
    expect(screen.getByText(/No logs yet/i)).toBeInTheDocument();

    const logs: LogEntry[] = [
      {
        id: "l1",
        level: LogLevel.Error,
        from: "Auth Service",
        time: "10:05:00",
        data: { error: "Token expired" },
      },
    ];
    rerender(
      <ReactFlowProvider>
        <LogViewer logs={logs} onClose={vi.fn()} onClearLogs={onClearLogs} />
      </ReactFlowProvider>,
    );

    expect(screen.getByText("Auth Service")).toBeInTheDocument();
    expect(screen.getByText('{"error":"Token expired"}')).toBeInTheDocument();

    await user.click(screen.getByText("Clear Logs"));
    expect(onClearLogs).toHaveBeenCalledTimes(1);
  });
});

describe("EdgeInspectorPopover", () => {
  const edge: Edge<EdgeData> = {
    id: "e-a-b",
    source: "api_gateway",
    target: "auth_service",
    data: { from: "api_gateway", to: "auth_service", label: "/auth" },
  };

  it("shows Delete Edge in Design mode and hides it in Simulate mode", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();

    const { rerender } = renderInFlow(
      <EdgeInspectorPopover
        edge={edge}
        mode="Design"
        onUpdate={vi.fn()}
        onDelete={onDelete}
        onClose={vi.fn()}
      />,
    );

    const deleteBtn = screen.getByText("Delete Edge");
    await user.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledTimes(1);

    rerender(
      <ReactFlowProvider>
        <EdgeInspectorPopover
          edge={edge}
          mode="Simulate"
          onUpdate={vi.fn()}
          onDelete={onDelete}
          onClose={vi.fn()}
        />
      </ReactFlowProvider>,
    );
    expect(screen.queryByText("Delete Edge")).not.toBeInTheDocument();
  });
});
