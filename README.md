# EasyGraphx

A browser-based diagram editor for **all 14 UML 2.5 diagram types**, **program flowcharts** (DIN 66001), **Nassi-Shneiderman structograms** (DIN 66261) and **entity-relationship models** (Chen notation). It can turn diagrams into working code and SQL, and AI assistants can work with it through **MCP**.

Built with React, TypeScript, [React Flow](https://reactflow.dev) and Tailwind CSS. It runs entirely in the browser: no account and no server.

![EasyGraphx: all UML 2.5 diagram types, flowcharts, structograms and ER models](./images/overview.png)

## Highlights

- **One project, many diagrams.** Mix class, sequence, state machine, flowchart, structogram and ER diagrams in one project, and switch between them in the sidebar.
- **From model to code.** Generate classes from a class diagram. Link an operation to a structogram or flowchart, and that diagram becomes the method body. Supported languages are **Java, C#, Python, TypeScript and Rust**. ER models become **SQL tables**.
- **Live checks.** UML 2.5 well-formedness rules, the DIN rules for flowcharts and structograms, and ER rules are checked while you draw. Click a problem to jump to it.
- **OOA / OOD.** Switch a class diagram between analysis level (domain concepts only) and design level (visibility, types, signatures, interfaces).
- **StarUML interchange.** Import and export `.mdj` projects.
- **Export.** Save diagrams as PNG, SVG or PDF; the PDF can hold one diagram or all of them on A4 pages.
- **AI assistants.** Claude Desktop, Claude Code or any other MCP client can create, edit, check and generate code from your diagrams, live in the open app.
- **Co-working.** Edit a project together, live, with the mouse pointers of the others: browsers connect directly over WebRTC (Google STUN, no server, no camera). One invite code and one answer code are exchanged, e.g. in a chat. Follow another participant's view or present to everybody; an optional TURN server helps in strict networks.
- **Design patterns.** 37 patterns ready to insert into a class diagram: all 23 GoF patterns, architecture (Layers, MVC, MVVM, Repository, Unit of Work, Dependency Injection, Event Bus, Service Locator), Null Object, Specification and game programming (Entity Component System, Game Loop, Double Buffer, Object Pool). Each is explained in the documentation with problem, solution, roles, pros and cons and tested code in Java, Python and TypeScript.
- **Design principles.** Documentation on SOLID, coupling and cohesion, composition over inheritance, DRY/KISS/YAGNI, GRASP, code smells and anti-patterns, and the way from analysis (OOA) to design (OOD); OOD class diagrams are checked for god classes, deep inheritance and mutual dependencies.
- **Find and rename.** Ctrl+F searches all diagrams; a class can be renamed everywhere, including its uses as a type.
- **Version history.** Named and automatic versions in the browser, a visual comparison with the current state, and restore.
- **Checks across diagrams.** Messages must be operations of the receiver's class, objects instances of existing classes, links instances of associations.
- **Installable app.** EasyGraphx can be installed as an app (PWA) and works offline.
- **Built-in documentation.** Press **F1** (or **?** in the toolbar) for a guide to the open diagram type: purpose, notation, elements, a walkthrough and common mistakes. It also covers code generation, pseudo code, ER → SQL and MCP.

## Screenshots

| | |
|---|---|
| ![Class diagram with the property panel](./images/gallery/class-diagram.png) **Class diagram** with the property panel | ![Generated C# code](./images/gallery/code-generation.png) **Code generation**: a linked structogram becomes the method body |
| ![Structograms](./images/gallery/structogram.png) **Structograms** with the outline editor | ![Flowchart to Python](./images/gallery/flowchart-to-code.png) **Flowchart → code** (here Python) |
| ![ER model](./images/gallery/er-model.png) **ER model** in Chen notation | ![SQL from the ER model](./images/gallery/er-to-sql.png) **ER → SQL** with the relational schema |
| ![Sequence diagram](./images/gallery/sequence.png) **Sequence diagram** with an `alt` fragment | ![MCP live connection](./images/gallery/mcp-live.png) **AI assistant (MCP)** editing the open project live |

The [gallery](./images/README.md) has descriptions and more screenshots, including the OOA level and a state machine.

## Diagram types

| Group | Diagrams |
|---|---|
| Structure | Class, package, object, component, deployment, composite structure, profile |
| Behavior | Use case, activity, state machine |
| Interaction | Sequence, communication, timing, interaction overview |
| Programming & data (not UML) | Program flowchart (PAP), structogram, entity-relationship model |

Each diagram type has its own palette and its own set of relationship kinds. Only connections that UML allows for that diagram type can be drawn. *File → New diagram from example* opens a ready-made example for every type.

### Class diagrams

- **Classifiers:** class, interface, enumeration, data type and primitive type. Each can have stereotypes, `{abstract}`, `{leaf}`, template parameters and constraints, and compartments can be hidden.
- **Attributes:** `visibility /name : Type [multiplicity] = default {readOnly, ordered, unique, id}`. Static features are underlined.
- **Operations:** `visibility name(dir param : Type [m] = default, …) : Return [m] {query}`. Abstract operations are shown in italics.
- **Relationships:** association, aggregation, composition, generalization, interface realization, dependency, usage, containment and note anchor.
  - Associations can carry role names, multiplicities, navigability, a reading direction, end properties, an ownership dot and an association class.
  - The decoration (triangle, diamond, arrow head) is always drawn at the **target**, the element you drag *to*.
- **Duplicate connections:** a second identical connection between the same two elements is refused. Hold **Alt** while dragging if you really want two, for example a billing address and a delivery address.

### Flowcharts and structograms

- **Flowcharts:** terminal, operation, decision, input/output, subroutine, connector and loop start/end. Label the lines that leave a decision, e.g. *yes* and *no*. A flowchart can be converted into a structogram.
- **Structograms:** statement, call, if/else, case selection, pre-test loop, counting loop, post-test loop, endless loop, exit and parallel. Edit the blocks on the canvas or in the outline on the right.
- **Pseudo code:** text such as `x := x + 1`, `input n`, `output sum` or `for i := 1 to n` is translated into real code.

### ER models

- **Elements:** entities, relationships and attributes. Entities and relationships can be weak; attributes can be key, multivalued or derived.
- **Lines:** write the cardinality on each line between an entity and a relationship, either Chen style (`1`, `n`, `m`) or `(min,max)`. A double line marks total participation.
- **SQL:** *SQL* shows the relational schema and the `CREATE TABLE` statements.
  - 1:n becomes a foreign key, and 1:1 a unique foreign key.
  - n:m and higher-degree relationships become their own table.
  - Weak entities get a composite key with `ON DELETE CASCADE`.

## Editor

- **Adding elements:** use the palette in the toolbar, or right-click the canvas.
- **Connecting:** drag from a dot on an element's border onto another element. The relationship kind is chosen in the toolbar.
- **Editing:** every element and relationship has a property panel on the right.
- **Layout and history:** hierarchical auto layout, undo/redo, and a light or dark theme.
- **Saving:**
  - Projects are saved automatically in the browser (`localStorage`).
  - *Save project as JSON* stores everything in one file.
  - *Open* reads EasyGraphx JSON, StarUML `.mdj` and `config.json` files from the old SolidJS version.

### Shortcuts

| Keys | Action |
|---|---|
| `Ctrl+Z` / `Ctrl+Shift+Z` or `Ctrl+Y` | Undo / redo |
| `Ctrl+D` | Duplicate the selection |
| `Ctrl+S` | Save the project as JSON |
| `Delete` / `Backspace` | Delete the selection |
| `Esc` | Clear the selection |
| `Alt` + drag | Add a second relationship of the same kind |
| `F1` | Open the documentation for the open diagram type |
| `Ctrl+F` | Find in all diagrams, rename a class everywhere |

## AI assistants (MCP)

EasyGraphx ships an [MCP](https://modelcontextprotocol.io) server, so an AI assistant can work on your diagrams. You can ask it, for example, to "model an online shop as a class diagram, implement `total()` as a structogram and generate C#".

```bash
npm run build:mcp                  # → dist-mcp/easygraphx-mcp.mjs
claude mcp add easygraphx -- node /path/to/EasyGraphx/dist-mcp/easygraphx-mcp.mjs
```

In this repository, Claude Code finds the server through `.mcp.json`. For Claude Desktop and other clients, add this to the client's configuration:

```json
{ "mcpServers": { "easygraphx": { "command": "node", "args": ["/path/to/EasyGraphx/dist-mcp/easygraphx-mcp.mjs"] } } }
```

The server can work in two modes:

- **Live:** switch on *MCP → Live connection* in the app, and the server works on the project open there. Changes appear immediately, and `Ctrl+Z` undoes them.
  - The connection runs over `ws://127.0.0.1:7310` and only accepts the app from `localhost`, `127.0.0.1` or `file://`.
  - Use `--allow-origin https://your.host` if you host the app elsewhere, and `--port` to change the port.
- **File:** without the app, start the server with `--file project.json`. It then works on that project file, which has the same format as *Save project as JSON*.

The server offers these tools:

| Group | Tools |
|---|---|
| Inspect | `list_diagrams`, `describe_kinds`, `get_diagram` |
| Diagrams | `create_diagram` (with its content in one call), `update_diagram`, `open_diagram`, `delete_diagram` |
| Edit | `add_elements`, `update_element`, `remove_elements`, `add_relationships`, `update_relationship`, `remove_relationships`, `auto_layout` |
| Check and code | `link_operation` (operation → structogram or flowchart), `validate`, `generate_code` |

Attributes and operations are written in UML notation, such as `- name : String [0..1]` or `+ total(n : Integer) : Real {query}`. Invalid requests, such as a relationship that the diagram type does not allow, are refused with an explanation, and nothing is changed.

## Not supported (yet)

N-ary and qualified associations, `{xor}` constraints, the ball-and-socket notation for interfaces, signals and receptions, active classes, tagged values in profiles, and XMI interchange.

## Development

Requires Node.js 20 or later.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # type-check, then build the app into dist/ and the MCP server into dist-mcp/
npm run build:mcp  # build only the MCP server
npm run lint
```

## Project layout

```
src/api/            model and logic, independent of React
  Uml.ts            elements, relationships, notation
  Diagrams.ts       diagram types, palettes, allowed relationships
  Storage.ts        project format, autosave, import of untrusted files
  Validation.ts     UML / DIN / ER checks
  CodeGen.ts        code generation (Java, C#, Python, TypeScript, Rust)
  Flowchart.ts      flowchart → structogram
  ErSql.ts          ER model → relational schema and SQL
  StarUml.ts        StarUML .mdj import and export
  Export.ts, Pdf.ts, Zip.ts, Layout.ts, Notation.ts, McpLink.ts
src/components/
  reactflow/        canvas: element views, edges, markers
  uml/              property panels
  basic/            form controls and icons
mcp/                MCP server (stdio) and the live bridge to the app
```

## License

MIT
