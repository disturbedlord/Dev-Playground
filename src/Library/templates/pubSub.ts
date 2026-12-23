/**
 * @file pubSub.ts
 * @description Built-in Pub/Sub Broker template that fans out every incoming
 * message to all connected subscribers via `Emit()`.
 */

import { MdCellTower } from "react-icons/md";
import type { Template } from "../types";

/**
 * Pub/Sub Broker template that broadcasts each published event to every
 * connected downstream subscriber simultaneously and acknowledges the publisher.
 */
export const pubSubTemplate: Template = {
  id: "pubSub",
  name: "Pub/Sub Broker",
  description: "Fans out every published event to all connected subscribers",
  icon: MdCellTower,
  color: "#9333EA",
  builtIn: true,
  configSchema: [],
  code: `// ============================================================
// PUB/SUB BROKER (Fan-out)
// Real world: SNS / Kafka topic / Redis PubSub broadcasting an
//             event to multiple independent consumer services.
// This sketch: for each incoming message, calls Emit() to EVERY
//              connected target and replies { published, fanout }.
// ============================================================

while (true) {
  const msg = await Receive();
  const subscribers = Targets();

  if (subscribers.length === 0) {
    Log("Event received with 0 subscribers", LogLevel.Warning);
    Respond(msg, { published: false, fanout: 0 });
    continue;
  }

  for (const sub of subscribers) {
    Emit(sub, msg.payload);
  }

  Log(\`Broadcasted event to \${subscribers.length} subscribers\`);
  Respond(msg, { published: true, fanout: subscribers.length });
}
`,
};
