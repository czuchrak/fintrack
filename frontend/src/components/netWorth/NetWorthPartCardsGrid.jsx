import { Grid, IconButton, Tooltip } from "@mui/material";
import NetWorthPartCard from "./NetWorthPartCard";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { arrayMoveImmutable } from "array-move";
import moveOutline from "@iconify/icons-eva/move-outline";
import { Icon } from "@iconify/react";
import useNetWorthServiceActions from "../../serviceActions/NetWorthServiceActions";

function SortablePartCard({ part, handleChangePart }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: part.id });

  const dragHandle = (
    <Tooltip title="Zmień kolejność" placement="bottom">
      <IconButton
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        sx={{ cursor: isDragging ? "grabbing" : "grab", touchAction: "none" }}
      >
        <Icon icon={moveOutline} width={16} height={16} />
      </IconButton>
    </Tooltip>
  );

  return (
    <Grid
      ref={setNodeRef}
      size={{ xs: 12, sm: 6, md: 3 }}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        position: "relative",
        zIndex: isDragging ? 1 : undefined,
      }}
    >
      <NetWorthPartCard
        part={part}
        dragHandle={dragHandle}
        handleChangePart={handleChangePart}
      />
    </Grid>
  );
}

export default function NetWorthPartCardsGrid({ parts, handleChangePart }) {
  const netWorthServiceActions = useNetWorthServiceActions();
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDragEnd = async ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const oldIndex = parts.findIndex((x) => x.id === active.id);
    const newIndex = parts.findIndex((x) => x.id === over.id);
    const newItems = arrayMoveImmutable(parts, oldIndex, newIndex);
    await netWorthServiceActions.changeOrders(newItems.map((x) => x.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={parts.map((x) => x.id)} strategy={rectSortingStrategy}>
        <Grid container spacing={3}>
          {parts.map((part) => (
            <SortablePartCard
              key={part.id}
              part={part}
              handleChangePart={handleChangePart}
            />
          ))}
        </Grid>
      </SortableContext>
    </DndContext>
  );
}
