"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import BlockListControls from "./BlockListControls";
import GripIcon from "@/components/admin/GripIcon";

export interface SortableBlockRow {
  id: number;
  label: string;
  visible: boolean;
}

// Whole-page reorder — a real drag can move a block several positions in
// one gesture, so this posts the full new order rather than an adjacent
// swap. Optimistic locally, rolled back on a failed save so the UI never
// silently diverges from the server.
export default function SortableBlockList({
  initialBlocks,
  isAgency,
}: {
  initialBlocks: SortableBlockRow[];
  isAgency: boolean;
}) {
  const [blocks, setBlocks] = useState(initialBlocks);
  const [error, setError] = useState<string | null>(null);
  const ids = useMemo(() => blocks.map((b) => String(b.id)), [blocks]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = blocks.findIndex((b) => String(b.id) === active.id);
    const newIndex = blocks.findIndex((b) => String(b.id) === over.id);
    const reordered = arrayMove(blocks, oldIndex, newIndex);
    const previous = blocks;
    setBlocks(reordered);
    setError(null);

    const res = await fetch("/api/admin/blocks/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: reordered.map((b) => b.id) }),
    });
    if (!res.ok) {
      setBlocks(previous);
      setError("Failed to save the new order — please try again.");
    }
  }

  async function removeBlock(id: number) {
    if (!window.confirm("Remove this block? This can't be undone.")) return;
    setError(null);
    const previous = blocks;
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    const res = await fetch(`/api/admin/blocks/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setBlocks(previous);
      setError("Failed to remove — please try again.");
    }
  }

  return (
    <div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="admin-card flex flex-col divide-y divide-text-muted/10">
            {blocks.map((block) => (
              <SortableRow key={block.id} block={block} isAgency={isAgency} onRemove={removeBlock} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {error && <p className="mt-2 font-body text-sm text-destructive">{error}</p>}
    </div>
  );
}

function SortableRow({
  block,
  isAgency,
  onRemove,
}: {
  block: SortableBlockRow;
  isAgency: boolean;
  onRemove: (id: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: String(block.id),
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className="flex items-center justify-between px-5 py-4"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${block.label}`}
          className="cursor-grab touch-none text-text-muted hover:text-text-secondary active:cursor-grabbing"
        >
          <GripIcon />
        </button>
        <p className="font-body text-text-primary">{block.label}</p>
        <span className={`admin-badge ${block.visible ? "admin-badge-positive" : "admin-badge-neutral"}`}>
          {block.visible ? "Visible" : "Hidden"}
        </span>
      </div>
      <div className="flex items-center gap-4">
        <BlockListControls blockId={block.id} visible={block.visible} />
        {isAgency && (
          <button
            type="button"
            onClick={() => onRemove(block.id)}
            className="admin-btn-danger px-3 py-1.5 font-body text-sm"
          >
            Remove
          </button>
        )}
        <Link href={`/admin/content/${block.id}`} className="font-body text-sm text-primary underline underline-offset-4">
          Edit →
        </Link>
      </div>
    </div>
  );
}
