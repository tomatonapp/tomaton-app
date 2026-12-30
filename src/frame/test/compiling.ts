/** Compiles generated types with a frontend that uses them, to see that they are TypeScript and refuse what they should. */
import ts from 'typescript';

/** What TypeScript says of `files`, compiled together strictly; each by its name, as `/frontend/<name>`. */
export const diagnosticsOf = (files: Readonly<Record<string, string>>): ReadonlyArray<string> => {
	const sources = new Map(Object.entries(files).map(([name, text]) => [`/frontend/${name}`, text]));
	const options: ts.CompilerOptions = {
		strict: true,
		noEmit: true,
		target: ts.ScriptTarget.ES2022,
		module: ts.ModuleKind.ESNext,
		moduleResolution: ts.ModuleResolutionKind.Bundler,
		allowImportingTsExtensions: true,
		lib: ['lib.es2022.d.ts'],
		types: [],
	};
	const host = ts.createCompilerHost(options);
	const getSourceFile = host.getSourceFile.bind(host);
	host.getSourceFile = (name, version) => {
		const text = sources.get(name);
		return text === undefined ? getSourceFile(name, version) : ts.createSourceFile(name, text, version);
	};
	host.fileExists = (name) => sources.has(name) || ts.sys.fileExists(name);
	host.directoryExists = (name) => name === '/frontend' || ts.sys.directoryExists(name);
	host.realpath = (name) => name;
	host.readFile = (name) => sources.get(name) ?? ts.sys.readFile(name);
	const program = ts.createProgram([...sources.keys()], options, host);
	return ts.getPreEmitDiagnostics(program).map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
};
