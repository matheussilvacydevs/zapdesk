'use client';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { useState } from 'react';
import { cx } from '../ui';

export type DndColumn<T> = { id: string; items: T[]; header: React.ReactNode; footer?: React.ReactNode; accepts?: boolean; tint?: string };

// primeiro o que está sob o dedo/mouse; se nada, o que mais se sobrepõe
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : rectIntersection(args);
};

/**
 * Quadro com colunas e itens arrastáveis (mouse e toque).
 * onMove(itemId, colunaDestino, antesDoItem | null)
 */
export function KanbanDnd<T extends { id: string }>({
  columns, renderItem, onMove, sortable = true,
}: {
  columns: DndColumn<T>[];
  renderItem: (item: T, dragging?: boolean) => React.ReactNode;
  onMove: (itemId: string, toColumn: string, beforeId: string | null) => void;
  sortable?: boolean;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );
  const [active, setActive] = useState<T | null>(null);
  const [over, setOver] = useState<{ col: string; before: string | null } | null>(null);
  const colOf = (itemId: string) => columns.find((c) => c.items.some((i) => i.id === itemId))?.id;

  function target(e: DragOverEvent | DragEndEvent) {
    const id = e.over?.id ? String(e.over.id) : null;
    if (!id) return null;
    if (id.startsWith('col:')) return { col: id.slice(4), before: null };
    const itemId = id.slice(5);
    const col = colOf(itemId);
    return col ? { col, before: sortable ? itemId : null } : null;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={(e: DragStartEvent) => setActive(columns.flatMap((c) => c.items).find((i) => i.id === e.active.id) ?? null)}
      onDragOver={(e) => setOver(target(e))}
      onDragCancel={() => { setActive(null); setOver(null); }}
      onDragEnd={(e) => {
        const t = target(e);
        const id = String(e.active.id);
        setActive(null);
        setOver(null);
        if (!t || t.before === id) return;
        const col = columns.find((c) => c.id === t.col);
        if (!col || col.accepts === false) return;
        const from = colOf(id);
        if (from === t.col && !sortable) return;
        // soltar logo depois de si mesmo não muda nada
        if (from === t.col && t.before) {
          const items = col.items;
          if (items.findIndex((i) => i.id === t.before) === items.findIndex((i) => i.id === id) + 1) return;
        }
        onMove(id, t.col, t.before);
      }}
    >
      <div className="flex h-full snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-3 scroll-thin md:snap-none md:px-4">
        {columns.map((c) => (
          <Column key={c.id} col={c} highlight={!!active && over?.col === c.id && c.accepts !== false} blocked={!!active && c.accepts === false}>
            {c.items.map((item) => (
              <Item key={item.id} id={item.id} showLine={!!active && sortable && over?.before === item.id && active.id !== item.id}>
                {renderItem(item)}
              </Item>
            ))}
          </Column>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>{active ? <div className="rotate-2 cursor-grabbing opacity-95 shadow-2xl">{renderItem(active, true)}</div> : null}</DragOverlay>
    </DndContext>
  );
}

function Column<T>({ col, highlight, blocked, children }: { col: DndColumn<T>; highlight: boolean; blocked: boolean; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id: `col:${col.id}` });
  return (
    <section
      ref={setNodeRef}
      className={cx(
        'flex w-[85vw] max-w-[19rem] shrink-0 snap-center flex-col rounded-2xl bg-slate-200/50 transition sm:w-72 dark:bg-slate-50',
        highlight && 'bg-emerald-50 ring-2 ring-emerald-400 dark:bg-emerald-50',
        blocked && 'opacity-50',
      )}
      style={col.tint && !highlight ? { background: `color-mix(in oklab, ${col.tint} 7%, transparent)` } : undefined}
    >
      {col.header}
      <div className="min-h-16 flex-1 space-y-2 overflow-y-auto px-2 pb-2 scroll-thin">{children}</div>
      {col.footer}
    </section>
  );
}

function Item({ id, showLine, children }: { id: string; showLine: boolean; children: React.ReactNode }) {
  const drag = useDraggable({ id });
  const drop = useDroppable({ id: `item:${id}` });
  return (
    <div ref={(el) => { drag.setNodeRef(el); drop.setNodeRef(el); }} {...drag.attributes} {...drag.listeners} className={cx('relative touch-manipulation select-none outline-none', drag.isDragging && 'opacity-30')}>
      {showLine && <div className="absolute -top-1.5 left-1 right-1 h-1 rounded-full bg-emerald-500" />}
      {children}
    </div>
  );
}
