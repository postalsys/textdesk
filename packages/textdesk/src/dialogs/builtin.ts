import { List } from '../controls/list.js';
import { TextView } from '../controls/text-view.js';
import { Button } from '../controls/button.js';
import { cm } from '../core/commands.js';
import { clamp } from '../core/geometry.js';
import { strings } from '../core/strings.js';
import { themes } from '../core/theme.js';
import { Application } from '../view/application.js';
import type { View } from '../view/view.js';
import { Window } from '../view/window.js';
import { Dialog } from './dialog.js';

const NAMES: Record<string, 'themeBorland' | 'themeBlackwhite' | 'themeMonochrome' | 'themeContrast'> = {
    borland: 'themeBorland',
    blackwhite: 'themeBlackwhite',
    monochrome: 'themeMonochrome',
    contrast: 'themeContrast'
};

/** Lets the user try the colour themes. Cancel returns to the one from before. */
export async function themeDialog(app: Application): Promise<string> {
    const before = app.theme;
    const names = Object.keys(themes);
    const dialog = new Dialog({ title: strings.theme, width: 36, height: names.length + 7 });
    const list = new List<string>({
        items: names.map(name => ({ text: NAMES[name] ? strings[NAMES[name]] : name, value: name })),
        onSelect: item => {
            app.theme = item?.value ?? before;
        }
    });
    list.value = before.name;
    dialog.add(list, 3, 2, 30, names.length);
    dialog.addButtons(names.length + 3, [new Button(strings.ok, cm.ok, { default: true }), new Button(strings.cancel, cm.cancel)]);
    dialog.startAt(list);
    if ((await app.desktop.exec(dialog)) !== cm.ok) {
        app.theme = before;
    }
    return app.theme.name;
}

/** Name of the help topic for a view: its own, or that of the nearest parent that has one. */
function topicOf(view: View | null): string {
    for (let item = view; item; item = item.parent) {
        if (item.topic) {
            return item.topic;
        }
    }
    return 'index';
}

/** Opens a help topic in a window. The topic of the focused view when none is given. */
export function openHelp(app: Application, topic = topicOf(app.focusedView)): Window {
    const own = app.helpTopics[topic] ?? app.helpTopics.index ?? '';
    const text = [own, `${strings.helpKeysTitle}\n\n${strings.helpKeys}`].filter(Boolean).join('\n\n\n');
    const view = new TextView({ text });
    const window = new Window({
        title: strings.help,
        pane: 'cyan',
        width: clamp(app.cols - 10, 38, 76),
        height: clamp(app.rows - 6, 12, 30)
    });
    window.setContent(view);
    view.onKey = event => {
        if (event.key === 'Esc') {
            window.close();
            return true;
        }
        return TextView.prototype.onKey.call(view, event);
    };
    // Help also opens over a dialog, and then has to be closed before the dialog goes on
    if (app.desktop.modal) {
        void app.desktop.exec(window);
    } else {
        app.desktop.open(window);
    }
    return window;
}

Object.assign(Application.prototype, {
    showHelp(this: Application) {
        openHelp(this);
    },
    showThemes(this: Application) {
        this.guard(() => themeDialog(this));
    }
});
