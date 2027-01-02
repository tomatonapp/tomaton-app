#!/usr/bin/env node
/** Writes the specs of the files of an app into `spec/`: `npm run spec`. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Console, Effect } from 'effect';
import { makeAgentInitSpec } from '../spec/agent_init_spec.ts';
import { makeDisplayStringsSpec, makeManifestSpec } from '../spec/app_spec.ts';
import { makeAsyncAgentSpec, makeAsyncInitSpec, makeAsyncMainSpec } from '../spec/async_spec.ts';
import { makeSyncAgentSpec, makeSyncInitSpec, makeSyncMainSpec } from '../spec/sync_spec.ts';

const FOLDER = new URL('../../spec/', import.meta.url);

const writeSpec = Effect.fn(function* ({ name, spec }: { readonly name: string; readonly spec: Readonly<Record<string, unknown>> }) {
	const file = fileURLToPath(new URL(name, FOLDER));
	yield* Effect.sync(() => writeFileSync(file, `${JSON.stringify(spec, null, '\t')}\n`));
	yield* Console.log(`wrote ${file}`);
});

const main = Effect.gen(function* () {
	yield* Effect.sync(() => mkdirSync(FOLDER, { recursive: true }));
	yield* writeSpec({ name: 'manifest.schema.json', spec: makeManifestSpec() });
	yield* writeSpec({ name: 'display-strings.schema.json', spec: makeDisplayStringsSpec() });
	yield* writeSpec({ name: 'agent-init.schema.json', spec: makeAgentInitSpec() });
	yield* writeSpec({ name: 'sync-init.schema.json', spec: makeSyncInitSpec() });
	yield* writeSpec({ name: 'sync-main.schema.json', spec: makeSyncMainSpec() });
	yield* writeSpec({ name: 'sync-agent.schema.json', spec: makeSyncAgentSpec() });
	yield* writeSpec({ name: 'async-init.schema.json', spec: makeAsyncInitSpec() });
	yield* writeSpec({ name: 'async-main.schema.json', spec: makeAsyncMainSpec() });
	yield* writeSpec({ name: 'async-agent.schema.json', spec: makeAsyncAgentSpec() });
});

Effect.runSync(main);
