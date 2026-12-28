# Controls and charts

![The gallery sample](images/gallery.png)

`node samples/gallery/main.ts` shows all of them.

## For dashboards

All of these have a `title` for the frame of their panel and take new values through `data`. Enter or a double click sends their `command`, if they have one.

| View        | Data                                                                                  | Options                                                        |
| ----------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `BarList`   | `{ label: value }` or `[{ label, value, tone }]`                                      | `max`, `tone`, `format`                                        |
| `Columns`   | numbers, oldest first                                                                 | `max`, `label(index)`, `labelStep`, `summary`, `toneOf(value)` |
| `Gauge`     | `{ value, max, label, text }`, or a list of them with `{ label, text }` notes between | `warning`, `problem`: shares where the colour changes          |
| `Sparkline` | numbers                                                                               | `tone`, `format`                                               |
| `BigNumber` | a number, a text or `{ value, label, note, tone }`                                    | `format`                                                       |
| `Table`     | rows as objects or lists                                                              | `columns`, `sort`, `id`, `onSelect`                            |
| `List`      | texts or `{ text, value, note, tone }`                                                | `onSelect`                                                     |
| `Tree`      | `{ text, children, expanded, load }`                                                  | `onSelect`                                                     |
| `LogView`   | lines, or `append(line)` for new ones                                                 | `limit`                                                        |
| `TextView`  | a text                                                                                | `wrap`                                                         |

### Tables

```ts
new Table<Account>({
    title: 'Accounts',
    columns: [
        { title: 'Account', key: 'id', priority: 2 },
        { title: 'State', key: 'state', priority: 1, tone: value => (value === 'connected' ? 'good' : 'problem') },
        { title: 'Messages', key: 'count', align: 'right' }
    ],
    sort: '-count',
    id: 'id',
    command: 'account.open'
});
```

- When the table is too narrow, long texts are shortened first. Then the columns with the lowest `priority` are left out.
- With `id`, the current row stays the same one when the data is replaced.
- A click on a heading sorts by it. So do Ctrl+Left and Ctrl+Right, and Ctrl+Up and Ctrl+Down choose the order.
- `/` or F7 filters rows, Esc ends the filter. Typing a letter jumps to the next row that starts with it.

Lists, trees and logs are filtered in the same way.

### Logs

A `LogView` follows new lines until the user scrolls up, and again after End. Space pauses it. Left and Right show the rest of long lines.

## For dialogs

![A dialog with every control](images/dialog.png)

| Control      | Value                     | Options                                                                                                                    |
| ------------ | ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Input`      | text                      | `kind` (`email`, `url`, `number`, `integer`), `min`, `max`, `minLength`, `maxLength`, `password`, `placeholder`, `history` |
| `Memo`       | text with several lines   | `maxLength`, `readOnly`                                                                                                    |
| `CheckBox`   | `boolean`                 |                                                                                                                            |
| `CheckGroup` | list of the chosen values | `options`                                                                                                                  |
| `RadioGroup` | the chosen value          | `options`                                                                                                                  |
| `ComboBox`   | the chosen value          | `options`                                                                                                                  |
| `List`       | the current value         | `items`                                                                                                                    |
| `Button`     |                           | `command` or `onPress`, `default`                                                                                          |

All of them take `name`, `label`, `value`, `required`, `validate`, `onChange`, `help` and `anchor`. `validate` returns a message or `null`. A dialog checks its controls before it closes with OK, shows the first message and moves the focus there.

`Label`, `StaticText`, `GroupBox` and `ProgressBar` complete a dialog.

Editing keys are the usual ones: Ctrl+C, X, V, Z, Y and A, Shift with the arrows selects, Ctrl or Alt with the arrows moves by words. A field with `password` never copies its text.
