import fs from 'node:fs/promises';

/** Where a form or dashboard comes from: a path, a file URL, or the object itself. */
export type JsonSource<T> = string | URL | T;

/** Reads a design file and checks it. The message of an error names the file and everything that is wrong. */
export async function readJson<T extends object>(source: JsonSource<T>, check: (data: unknown) => string[]): Promise<T> {
    const isFile = typeof source === 'string' || source instanceof URL;
    const name = isFile ? String(source) : 'The design';
    let data: unknown = source;
    if (isFile) {
        const text = await fs.readFile(source, 'utf8');
        try {
            data = JSON.parse(text);
        } catch (error) {
            throw new Error(`${name} is not valid JSON: ${(error as Error).message}`, { cause: error });
        }
    }
    const problems = check(data);
    if (problems.length) {
        throw new Error(`${name} can not be used:\n${problems.map(problem => `- ${problem}`).join('\n')}`);
    }
    return data as T;
}
