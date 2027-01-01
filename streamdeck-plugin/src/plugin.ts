import streamDeck from "@elgato/streamdeck";
import { DalamudBridge } from "./bridge";
import { JobAction } from "./actions/job-action";
import { WindowAction } from "./actions/window-action";
import { ActiveJobAction } from "./actions/active-job-action";

const bridge = new DalamudBridge();
bridge.start(42069);

streamDeck.actions.registerAction(new JobAction(bridge));
streamDeck.actions.registerAction(new WindowAction(bridge));
streamDeck.actions.registerAction(new ActiveJobAction(bridge));

streamDeck.connect();
