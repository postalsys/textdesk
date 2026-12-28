import type { Canvas } from './canvas.js';
import { Frame } from './frame.js';
import type { View } from './view.js';

/** A tiled frame around one view. A `Grid` makes them for its views. */
export class Panel extends Frame {
    readonly content: View;

    constructor(content: View) {
        // The frame has the colours of its content
        super({ name: content.name, ...(content.pane ? { pane: content.pane } : {}) });
        this.content = content;
        this.add(content);
        content.framed = true;
    }

    override get canFocus(): boolean {
        return this.visible && this.content.canFocus;
    }

    override layout(): void {
        this.content.setBounds(1, 1, this.width - 2, this.height - 2);
    }

    override minSize(): { width: number; height: number } {
        const { width, height } = this.content.minSize();
        return { width: width + 2, height: height + 2 };
    }

    protected override scrollSource(): View {
        return this.content;
    }

    override draw(canvas: Canvas): void {
        this.title = this.content.title;
        super.draw(canvas);
    }

    override get tabInside(): boolean {
        return false;
    }
}
