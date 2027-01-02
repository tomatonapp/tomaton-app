/** The example of the README, a whole app of a pile of stones that actors take from, for the tests: as it is, or with something changed in it. */
import { readExample } from '../../shared/test/making.ts';

export { bytesOf } from '../../../test/bytes.ts';
export { as } from '../../../test/schema_json.ts';
export { addField, AGENT_FILE, AGENT_INIT_FILE, type Files, readAppFiles, refusalOf } from '../../shared/test/making.ts';

export const { manifest: EXAMPLE_MANIFEST, exampleFiles, exampleApp, exampleDefinitions } = readExample(new URL('example/', import.meta.url));
