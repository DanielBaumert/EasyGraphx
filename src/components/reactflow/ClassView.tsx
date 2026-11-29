import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo, type ReactNode } from 'react';
import { useAnalysis } from './DiagramContext';
import type { ClassNode } from '../../api/Storage';
import {
  attributeToString, classifierNameLine, constraintToString, classifierPropertyLine, classifierStereotypeLine, operationToString,
} from '../../api/Uml';

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left];

/** Four loose-mode handles; edges are drawn floating so the handle only starts the drag. */
export function ConnectHandles() {
  return (
    <>
      {SIDES.map(side => (
        <Handle key={side} id={side} type="source" position={side} className="uml-handle" />
      ))}
    </>
  );
}

function Compartment({ children, empty }: { children: ReactNode; empty: boolean }) {
  return (
    <div className="flex flex-col border-t border-[var(--uml-line)] px-2 py-1 min-h-3">
      {empty ? null : children}
    </div>
  );
}

function UMLClassNode({ data, selected }: NodeProps<ClassNode>) {
  // OOA: the domain only (no visibility, types, parameters, template parameters).
  const analysis = useAnalysis();
  const stereotype = classifierStereotypeLine(data);
  const props = classifierPropertyLine(data);
  const isEnum = data.kind === 'enumeration';
  const isInterface = data.kind === 'interface';
  const isPrimitive = data.kind === 'primitiveType';

  // UML allows suppressing compartments; empty ones are kept for classes (conventional look).
  const showAttributes = !data.hideAttributes && (data.attributes.length > 0 || (!isEnum && !isInterface && !isPrimitive));
  const showOperations = !data.hideOperations && (data.methods.length > 0 || (!isEnum && !isPrimitive));
  const showLiterals = isEnum || data.literals.length > 0;

  return (
    <div className={`uml-node relative min-w-36 rounded-[3px] border bg-[var(--uml-node-bg)] text-[var(--uml-text)] font-mono text-xs leading-5
      ${selected ? 'border-[var(--uml-accent)] outline outline-1 outline-[var(--uml-accent)]' : 'border-[var(--uml-line)]'}`}>
      <ConnectHandles />
      {!analysis && data.templateParameters?.trim() && (
        <div className="absolute -top-3 -right-4 border border-dashed border-[var(--uml-line)] bg-[var(--uml-node-bg)] px-1 leading-4 text-[11px] italic">
          {data.templateParameters.trim()}
        </div>
      )}
      <div className="flex flex-col items-center px-3 py-1.5 text-center">
        {stereotype && <div className="text-[11px]">{stereotype}</div>}
        <div className={`text-sm font-bold ${data.isAbstract ? 'italic' : ''}`}>{classifierNameLine(data) || ' '}</div>
        {props && <div className="text-[11px]">{props}</div>}
      </div>
      {showLiterals && (
        <Compartment empty={data.literals.length === 0}>
          {data.literals.map(l => <div key={l.id}>{l.name}</div>)}
        </Compartment>
      )}
      {showAttributes && (
        <Compartment empty={data.attributes.length === 0}>
          {data.attributes.map(a => (
            <div key={a.id} className={`whitespace-nowrap ${a.isStatic ? 'underline' : ''}`}>{attributeToString(a, analysis)}</div>
          ))}
        </Compartment>
      )}
      {showOperations && (
        <Compartment empty={data.methods.length === 0}>
          {data.methods.map(m => (
            <div key={m.id} className={`whitespace-nowrap ${m.isStatic ? 'underline' : ''} ${m.isAbstract ? 'italic' : ''}`}>
              {operationToString(m, analysis)}
            </div>
          ))}
        </Compartment>
      )}
      {(data.constraints?.length ?? 0) > 0 && (
        // UML 2.5 allows additional named compartments; constraints go in one named "constraints".
        <Compartment empty={false}>
          <div className="text-center text-[10px] italic opacity-70">constraints</div>
          {data.constraints!.map(c => <div key={c.id} className="whitespace-nowrap">{constraintToString(c)}</div>)}
        </Compartment>
      )}
    </div>
  );
}

export default memo(UMLClassNode);
