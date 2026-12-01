# Gallery

Screenshots of EasyGraphx with the example project *Online shop*. Every diagram in it was created by an AI assistant through the [MCP server](../README.md#ai-assistants-mcp).

### Class diagram with the property panel
An OOD class diagram showing inheritance, an interface with two realizations, composition, aggregation and an enumeration. It also has two associations to `Address` with different roles (billing and delivery) and a constraint `{stock >= 0}`. The panel on the right edits the selected class.

![Class diagram](./gallery/class-diagram.png)

### Code generation
The C# code for the class diagram, with one file per class. `Product.isAvailable()` is linked to a structogram, so the generator turns that structogram into the method body. Java, Python, TypeScript and Rust work the same way.

![Generated C# code](./gallery/code-generation.png)

### Analysis level (OOA)
The same domain at analysis level, with names and multiplicities only and no types or visibility. The OOA / OOD switch is in the toolbar.

![OOA class diagram](./gallery/ooa-analysis.png)

### Structograms (Nassi-Shneiderman, DIN 66261)
Three structograms: `isAvailable`, bubble sort with nested loops, and binary search. They are edited on the canvas or in the outline on the right.

![Structograms](./gallery/structogram.png)

### Program flowchart (DIN 66001) to code
Euclid's algorithm as a flowchart. The loop is detected and translated into a `while` loop, here in Python. *Convert to structogram* turns the flowchart into a structogram.

![Flowchart to Python](./gallery/flowchart-to-code.png)

### Entity-relationship model (Chen notation)
A university model with entities, relationships and attributes:
- a weak entity `Exam` with an identifying relationship,
- an n:m relationship with its own attribute `grade`,
- key, multivalued and derived attributes,
- total participation.

![ER model](./gallery/er-model.png)

### ER model to SQL
The relational schema and the `CREATE TABLE` statements for the model above:
- foreign keys,
- a join table for n:m,
- a separate table for the multivalued attribute,
- `ON DELETE CASCADE` for the weak entity.

![SQL from the ER model](./gallery/er-to-sql.png)

### Sequence diagram
A checkout process with an `alt` fragment and synchronous, asynchronous and reply messages.

![Sequence diagram](./gallery/sequence.png)

### State machine
The life cycle of an order, with triggers, guards, effects and entry/do activities.

![State machine](./gallery/state-machine.png)

### AI assistant (MCP), live
An AI assistant has just created this use case diagram through the MCP server. It appeared immediately in the open app and can be undone with Ctrl+Z.

![MCP live connection](./gallery/mcp-live.png)
