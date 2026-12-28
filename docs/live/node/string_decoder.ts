// The terminal of the browser hands over text, so nothing is left to decode
export class StringDecoder {
    write(data: string): string {
        return data;
    }
    end(): string {
        return '';
    }
}
