/**
 * @file nodeFactory.test.ts
 * @description Unit tests for technical name generation and node/edge factories.
 */

import { describe, expect, it } from "vitest";
import {
  createEdge,
  createGroupNode,
  createNodeFromTemplate,
  createTextNode,
  toTechnicalName,
} from "../../Components/utils/nodeFactory";
import { getTemplate } from "../../Library";

describe("toTechnicalName", () => {
  it("converts labels to clean snake_case IDs", () => {
    expect(toTechnicalName("Web Client", [])).toBe("web_client");
    expect(toTechnicalName("Server / API (v2)!", [])).toBe("server_api_v2");
    expect(toTechnicalName("   ", [])).toBe("component");
  });

  it("appends incremental suffixes on collision", () => {
    expect(toTechnicalName("Web Client", ["web_client"])).toBe("web_client_2");
    expect(
      toTechnicalName("Web Client", ["web_client", "web_client_2"]),
    ).toBe("web_client_3");
  });

  it("excludes currentId when renaming a node to itself", () => {
    expect(
      toTechnicalName("Web Client", ["web_client", "server"], "web_client"),
    ).toBe("web_client");
  });
});

describe("nodeFactory", () => {
  it("creates component nodes with cloned template defaults and unique IDs", () => {
    const serverTpl = getTemplate("server");
    const first = createNodeFromTemplate(serverTpl, { x: 10, y: 20 }, []);
    const second = createNodeFromTemplate(serverTpl, { x: 40, y: 50 }, [first]);

    expect(first.id).toBe("server_api");
    expect(second.id).toBe("server_api_2");
    expect(first.data.templateId).toBe("server");
    expect(first.data.configSchema).not.toBe(second.data.configSchema);
  });

  it("creates directed messageEdge objects preserving handles", () => {
    const edge = createEdge("a", "b", "bottom", "top");
    expect(edge).toMatchObject({
      id: "e-a-b",
      source: "a",
      target: "b",
      sourceHandle: "bottom",
      targetHandle: "top",
      type: "messageEdge",
      data: { from: "a", to: "b" },
    });
  });

  it("creates group and text annotation nodes", () => {
    const group = createGroupNode({ x: 0, y: 0 }, [], { label: "Backend" });
    const text = createTextNode({ x: 100, y: 100 }, [group]);

    expect(group.type).toBe("groupNode");
    expect(group.zIndex).toBe(-10);
    expect(text.type).toBe("textNode");
  });
});
