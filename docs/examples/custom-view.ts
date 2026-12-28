import {
    Application,
    Grid,
    View,
    type Canvas,
    type KeyEvent,
    type MouseEvent,
    type ViewOptions
} from 'textdesk';

// #region view
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** How busy every hour of a week was, from 0 to 1. The arrow keys and the mouse choose an hour. */
class WeekMap extends View {
    override title = 'Busy hours';
    private day = 0;
    private hour = 0;
    private values: readonly (readonly number[])[] = [];

    constructor(options: ViewOptions = {}) {
        super(options);
        this.focusable = true;
    }

    set data(values: readonly (readonly number[])[]) {
        this.values = values;
        this.invalidate();
    }

    override minSize(): { width: number; height: number } {
        return { width: 54, height: 9 };
    }

    draw(canvas: Canvas): void {
        const { colors } = canvas;
        DAYS.forEach((name, day) => {
            canvas.text(1, day, name, colors.muted);
            for (let hour = 0; hour < 24; hour++) {
                const value = this.values[day]?.[hour] ?? 0;
                const tone = canvas.tone(
                    value > 0.8 ? 'problem' : value > 0.5 ? 'warning' : 'good'
                );
                const current = this.focused && day === this.day && hour === this.hour;
                canvas.fill(
                    5 + hour * 2,
                    day,
                    2,
                    1,
                    current ? colors.current : tone,
                    current ? ' ' : value > 0.5 ? '█' : ' ░▒'[Math.round(value * 4)]
                );
            }
        });
        const chosen = this.values[this.day]?.[this.hour] ?? 0;
        canvas.text(
            1,
            8,
            `${DAYS[this.day]} ${this.hour}:00  ${Math.round(chosen * 100)}%`,
            colors.strong
        );
    }

    private choose(day: number, hour: number): boolean {
        if (day < 0 || day >= DAYS.length || hour < 0 || hour >= 24) {
            return false;
        }
        this.day = day;
        this.hour = hour;
        this.invalidate();
        return true;
    }

    override onKey(event: KeyEvent): boolean {
        const steps: Record<string, [number, number]> = {
            Left: [0, -1],
            Right: [0, 1],
            Up: [-1, 0],
            Down: [1, 0]
        };
        const step = steps[event.key];
        return step ? this.choose(this.day + step[0], this.hour + step[1]) : false;
    }

    override onMouse(event: MouseEvent): boolean {
        return event.action === 'down' && this.choose(event.y, (event.x - 5) >> 1);
    }
}
// #endregion

class Week extends Application {
    week = new WeekMap();
    override main = new Grid({ panels: { week: this.week } });

    override onStart(): void {
        this.week.data = DAYS.map((_, day) =>
            Array.from(
                { length: 24 },
                (_, hour) =>
                    Math.max(0, Math.sin(((hour - 6) / 14) * Math.PI)) *
                    (day > 4 ? 0.4 : 1 - day * 0.05)
            )
        );
    }
}

await new Week().run();
