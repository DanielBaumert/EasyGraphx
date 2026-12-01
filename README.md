# EasyGraphx

A browser-based editor for **UML 2.5 class diagrams**, built with React, TypeScript, [React Flow](https://reactflow.dev) and Tailwind CSS.

![](./images/preview08.png)

## Features

**Classifiers**: class, interface, enumeration, data type, primitive type
- Stereotypes (`«entity, persistent»`), visibility, `{abstract}` (italic name), `{leaf}`, template parameters
- Attributes: `visibility /name : Type [multiplicity] = default {readOnly, …}`; static features are underlined
- Operations: `visibility name(dir param : Type [m] = default, …) : Return [m] {query, …}`; abstract operations are in italics
- Enumeration literals, and compartments that can be hidden
- Constraints `{name: expression}` in a named `constraints` compartment; notes can be marked as constraints

**Relationships**: the decoration is always drawn at the **target** end, the element you drag *to*
| Kind | Notation |
|---|---|
| Association | solid line, role names, multiplicities, navigability (arrow / ×), reading direction ▶, derived `/name`, end properties `{ordered, subsets x, …}`, ownership dot •, association class (dashed line to a class) |
| Aggregation / Composition | hollow ◇ / filled ◆ diamond at the whole |
| Generalization | solid line, hollow triangle at the general classifier; generalization sets `name : Powertype {complete, disjoint}` |
| Interface realization | dashed line, hollow triangle at the interface |
| Dependency / Usage | dashed open arrow, optional stereotype (`«use»`, `«create»`, `«import»`, …) |
| Containment | ⊕ at the owner (ownership notation, not a metamodel relationship) |
| Note anchor | dashed line between a comment and an element |

**Other elements**: comments (notes) and resizable packages. Elements inside a package move with it.

**Editor**
- Side panel for every element. Relationships can be created from the class panel or by dragging from the dots on a node border onto another node.
- Right-click on the canvas to add elements. Right-click on a node to duplicate or delete it.
- Live UML 2.5 well-formedness checks: cyclic generalization, specialization of incompatible metaclasses (`maySpecializeType`), `{leaf}` specialization, composite end upper bound ≤ 1, realizations of non-interfaces, association-class misuse, inconsistent generalization sets, `{unique}`+`{nonunique}`, duplicate members, invalid multiplicities (bounds may be numbers, `*` or names such as `n`), and more.

### Not supported (yet)
N-ary associations, qualified associations, `{xor}` constraints between associations, interface ball-and-socket notation, signals/receptions, active classes, profiles with tagged values, and XMI interchange.
- Hierarchical auto layout (dagre), undo/redo, light/dark theme
- Autosave to `localStorage`, plus JSON save/open (also opens `config.json` files from the old SolidJS version)
- Export as PNG or SVG

### Shortcuts
| Keys | Action |
|---|---|
| `Ctrl+Z` / `Ctrl+Shift+Z` or `Ctrl+Y` | Undo / redo |
| `Ctrl+D` | Duplicate the selection |
| `Ctrl+S` | Save as JSON |
| `Delete` / `Backspace` | Delete the selection |
| `Esc` | Clear the selection |

## AI assistants (MCP)

EasyGraphx ships an [MCP](https://modelcontextprotocol.io) server, so an AI assistant such as Claude Desktop or Claude Code can create and edit diagrams, check them and generate code.

```bash
npm run build:mcp                  # → dist-mcp/easygraphx-mcp.mjs
claude mcp add easygraphx -- node /path/to/EasyGraphx/dist-mcp/easygraphx-mcp.mjs
```

In this repository Claude Code picks the server up from `.mcp.json`. For Claude Desktop and other clients:

```json
{ "mcpServers": { "easygraphx": { "command": "node", "args": ["/path/to/EasyGraphx/dist-mcp/easygraphx-mcp.mjs"] } } }
```

**Live:** switch on *MCP → Live connection* in the app. The server then works on the open project. Changes show up immediately, and Ctrl+Z undoes them.
- The connection uses `ws://127.0.0.1:7310` and only accepts the app from `localhost`, `127.0.0.1` or `file://`.
- Add `--allow-origin https://your.host` if you host the app somewhere else.
- Use `--port` to change the port.

**File:** without the app, the server can work on a project file instead: `--file project.json`. This is the same format as *File → Save project as JSON*.

The server offers these tools:

| Group | Tools |
|---|---|
| Inspect | `list_diagrams`, `describe_kinds`, `get_diagram` |
| Diagrams | `create_diagram` (content in one go), `update_diagram`, `open_diagram`, `delete_diagram` |
| Edit | `add_elements`, `update_element`, `remove_elements`, `add_relationships`, `update_relationship`, `remove_relationships`, `auto_layout` |
| Check and code | `link_operation` (operation → structogram/flowchart), `validate`, `generate_code` (Java, C#, Python, TypeScript, Rust; SQL for ER) |

Attributes and operations are written in UML notation, e.g. `- name : String [0..1]` or `+ total(n : Integer) : Real {query}`.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # type-check + production build into dist/ (and the MCP server into dist-mcp/)
npm run lint
```

## Project layout

```
mcp/              MCP server (stdio) and the live bridge to the app
src/api/          UML model + notation (Uml.ts), persistence (Storage.ts), validation, layout, image export
src/components/
  reactflow/      canvas node views, UML edge + SVG markers
  uml/            property panels (classifier, relationship, note, package)
  basic/          form controls
```
