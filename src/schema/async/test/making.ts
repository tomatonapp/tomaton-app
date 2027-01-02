/** The example of an async app, a whole app of a lantern that jumps about a ring and actors who walk to it, for the tests: as it is, or with something changed in it. */
import { readExample } from '../../shared/test/making.ts';

export { bytesOf, jsonBytesOf } from '../../../test/bytes.ts';
export { as } from '../../../test/schema_json.ts';
export { addField, AGENT_FILE, AGENT_INIT_FILE, type Files, refusalOf } from '../../shared/test/making.ts';

export const { manifest: EXAMPLE_MANIFEST, exampleFiles, exampleApp, exampleDefinitions } = readExample(new URL('example/', import.meta.url));
