import { useCallback, useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { crmApi } from "../api/crm";
import type { Contact, Deal, DealStage, Organization } from "../types/crm";
import {
  DEAL_STAGES,
  STAGE_DEFAULT_PROBABILITY,
  calcExpectedRevenue,
  isOpenDealOverdue,
  localTodayIso,
} from "../utils/format";
import { AppShell } from "../components/layout/AppShell";
import { PipelineMeterBar } from "../components/pipeline/PipelineMeterBar";
import { PipelineColumn } from "../components/pipeline/PipelineColumn";
import { DealCardContent } from "../components/pipeline/DealCard";
import { DealFormModal } from "../components/forms/DealFormModal";

type StageMap = Record<DealStage, Deal[]>;

function emptyStageMap(): StageMap {
  return {
    New: [],
    Qualified: [],
    Proposal: [],
    Negotiation: [],
    Won: [],
    Lost: [],
  };
}

function groupDealsByStage(deals: Deal[]): StageMap {
  const map = emptyStageMap();
  for (const d of deals) {
    map[d.stage].push(d);
  }
  for (const stage of DEAL_STAGES) {
    map[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  }
  return map;
}

function findDealLocation(
  map: StageMap,
  dealId: number,
): { stage: DealStage; index: number } | null {
  for (const stage of DEAL_STAGES) {
    const idx = map[stage].findIndex((d) => d.id === dealId);
    if (idx !== -1) return { stage, index: idx };
  }
  return null;
}

function parseDealId(dndId: string | number): number | null {
  const s = String(dndId);
  if (!s.startsWith("deal-")) return null;
  const num = Number(s.slice(5));
  return Number.isNaN(num) ? null : num;
}

function parseStageFromColId(dndId: string | number): DealStage | null {
  const s = String(dndId);
  if (!s.startsWith("col-")) return null;
  const stage = s.slice(4) as DealStage;
  return DEAL_STAGES.includes(stage) ? stage : null;
}

const kanbanCollisionDetection: CollisionDetection = (args) => {
  if (!args.pointerCoordinates) {
    return closestCorners(args);
  }
  const pointerHits = pointerWithin(args);
  if (pointerHits.length === 0) {
    return [];
  }
  const cardHit = pointerHits.find((hit) => String(hit.id).startsWith("deal-"));
  return cardHit ? [cardHit] : [pointerHits[0]];
};

function applyOptimisticStageFields(deal: Deal, nextStage: DealStage): Deal {
  if (deal.stage === nextStage) return deal;
  const nextProb = STAGE_DEFAULT_PROBABILITY[nextStage];
  const nextClose =
    nextStage === "Won" || nextStage === "Lost"
      ? localTodayIso()
      : deal.close_date;
  return {
    ...deal,
    stage: nextStage,
    probability: nextProb,
    expected_revenue: calcExpectedRevenue(deal.value, nextProb),
    close_date: nextClose,
    is_overdue: isOpenDealOverdue(nextStage, nextClose),
  };
}

interface DragDropOutcome {
  nextMap: StageMap;
  changed: boolean;
  targetStage: DealStage;
  targetIndex: number;
}

function reorderStage(
  map: StageMap,
  stage: DealStage,
  fromIndex: number,
  toIndex: number,
): StageMap {
  const reordered = arrayMove(map[stage], fromIndex, toIndex).map((d, idx) => ({
    ...d,
    position: idx,
  }));
  return { ...map, [stage]: reordered };
}

function moveDealToColumnEnd(
  map: StageMap,
  activeId: number,
  fromStage: DealStage,
  fromIndex: number,
  toStage: DealStage,
  originalDeal: Deal | null,
): { nextMap: StageMap; targetIndex: number } {
  const baseDeal = originalDeal ?? map[fromStage][fromIndex];
  const moved = applyOptimisticStageFields(baseDeal, toStage);
  const nextSrc = map[fromStage]
    .filter((d) => d.id !== activeId)
    .map((d, idx) => ({ ...d, position: idx }));
  const nextDest = [...map[toStage], moved].map((d, idx) => ({
    ...d,
    position: idx,
  }));
  return {
    nextMap: { ...map, [fromStage]: nextSrc, [toStage]: nextDest },
    targetIndex: nextDest.length - 1,
  };
}

function resolveDragDrop(
  currentMap: StageMap,
  activeId: number,
  activeLoc: { stage: DealStage; index: number },
  event: DragEndEvent,
  originalDeal: Deal | null,
): DragDropOutcome {
  const { active, over } = event;
  const unchanged: DragDropOutcome = {
    nextMap: currentMap,
    changed: false,
    targetStage: activeLoc.stage,
    targetIndex: activeLoc.index,
  };
  if (!over) return unchanged;

  const overDealId = parseDealId(over.id);
  if (overDealId !== null) {
    const overLoc = findDealLocation(currentMap, overDealId);
    if (
      overLoc &&
      overLoc.stage === activeLoc.stage &&
      overLoc.index !== activeLoc.index
    ) {
      return {
        nextMap: reorderStage(
          currentMap,
          activeLoc.stage,
          activeLoc.index,
          overLoc.index,
        ),
        changed: true,
        targetStage: activeLoc.stage,
        targetIndex: overLoc.index,
      };
    }
    return unchanged;
  }

  const colStage = parseStageFromColId(over.id);
  if (!colStage) return unchanged;

  if (colStage !== activeLoc.stage) {
    const { nextMap, targetIndex } = moveDealToColumnEnd(
      currentMap,
      activeId,
      activeLoc.stage,
      activeLoc.index,
      colStage,
      originalDeal,
    );
    return { nextMap, changed: true, targetStage: colStage, targetIndex };
  }

  if (currentMap[colStage].length > 1) {
    const translated = active.rect.current.translated;
    const dropAtTop =
      translated !== null && translated.top < over.rect.top + 85;
    const edgeIndex = dropAtTop ? 0 : currentMap[colStage].length - 1;
    if (activeLoc.index !== edgeIndex) {
      return {
        nextMap: reorderStage(currentMap, colStage, activeLoc.index, edgeIndex),
        changed: true,
        targetStage: colStage,
        targetIndex: edgeIndex,
      };
    }
  }

  return unchanged;
}

export function PipelinePage() {
  const [dealsByStage, setDealsByStage] = useState<StageMap>(emptyStageMap);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeDeal, setActiveDeal] = useState<Deal | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addStage, setAddStage] = useState<DealStage>("New");

  const snapshotRef = useRef<StageMap | null>(null);
  const originRef = useRef<{ stage: DealStage; index: number } | null>(null);
  const originDealRef = useRef<Deal | null>(null);
  const latestMapRef = useRef<StageMap>(dealsByStage);
  const moveSeqRef = useRef(0);
  const pendingMovesRef = useRef(0);
  const moveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    latestMapRef.current = dealsByStage;
  }, [dealsByStage]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const load = useCallback(async (isCancelled?: () => boolean) => {
    setError(null);
    try {
      const [dealList, orgList, contactList] = await Promise.all([
        crmApi.listDeals(),
        crmApi.listOrganizations(),
        crmApi.listContacts(),
      ]);
      if (isCancelled?.()) return;
      if (!snapshotRef.current && pendingMovesRef.current === 0) {
        setDealsByStage(groupDealsByStage(dealList));
      }
      setOrganizations(orgList);
      setContacts(contactList);
    } catch (err) {
      if (isCancelled?.()) return;
      setError(err instanceof Error ? err.message : "Could not load pipeline.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      crmApi.listDeals(),
      crmApi.listOrganizations(),
      crmApi.listContacts(),
    ])
      .then(([dealList, orgList, contactList]) => {
        if (cancelled) return;
        if (!snapshotRef.current && pendingMovesRef.current === 0) {
          setDealsByStage(groupDealsByStage(dealList));
        }
        setOrganizations(orgList);
        setContacts(contactList);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load pipeline.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleDragStart(event: DragStartEvent) {
    const dealId = parseDealId(event.active.id);
    if (dealId === null) return;
    const loc = findDealLocation(latestMapRef.current, dealId);
    if (!loc) return;
    const originalDeal = latestMapRef.current[loc.stage][loc.index];
    snapshotRef.current = latestMapRef.current;
    originRef.current = loc;
    originDealRef.current = originalDeal;
    setActiveDeal(originalDeal);
  }

  function handleDragCancel() {
    if (snapshotRef.current) {
      setDealsByStage(snapshotRef.current);
    }
    snapshotRef.current = null;
    originRef.current = null;
    originDealRef.current = null;
    setActiveDeal(null);
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;
    const activeId = parseDealId(active.id);
    if (activeId === null) return;

    const currentMap = latestMapRef.current;
    const activeLoc = findDealLocation(currentMap, activeId);
    if (!activeLoc) return;

    const colStage = parseStageFromColId(over.id);
    const overDealId = parseDealId(over.id);
    let overStage: DealStage | null = colStage;
    let overIndex = 0;

    if (colStage) {
      overIndex = currentMap[colStage].length;
    } else if (overDealId !== null) {
      const overLoc = findDealLocation(currentMap, overDealId);
      if (!overLoc) return;
      overStage = overLoc.stage;
      overIndex = overLoc.index;
    }

    if (!overStage || activeLoc.stage === overStage) return;

    setDealsByStage((prev) => {
      const srcLoc = findDealLocation(prev, activeId);
      if (!srcLoc || srcLoc.stage === overStage) return prev;
      const baseDeal =
        originDealRef.current ?? prev[srcLoc.stage][srcLoc.index];
      const moved = applyOptimisticStageFields(baseDeal, overStage!);
      const nextSrc = prev[srcLoc.stage].filter((d) => d.id !== activeId);
      const nextDest = [...prev[overStage!]];
      const clampedIdx = Math.max(0, Math.min(overIndex, nextDest.length));
      nextDest.splice(clampedIdx, 0, moved);
      return {
        ...prev,
        [srcLoc.stage]: nextSrc.map((d, idx) => ({ ...d, position: idx })),
        [overStage!]: nextDest.map((d, idx) => ({ ...d, position: idx })),
      };
    });
  }

  async function recoverAfterMoveError(seq: number, snapshot: StageMap) {
    if (seq === moveSeqRef.current && !snapshotRef.current) {
      setDealsByStage(snapshot);
      return;
    }
    if (snapshotRef.current) return;
    try {
      const refreshed = await crmApi.listDeals();
      if (!snapshotRef.current) {
        setDealsByStage(groupDealsByStage(refreshed));
      }
    } catch {
      // Keep existing error banner visible
    }
  }

  function enqueueDealMove(
    activeId: number,
    targetStage: DealStage,
    targetIndex: number,
    snapshot: StageMap,
  ) {
    const seq = ++moveSeqRef.current;
    pendingMovesRef.current += 1;

    moveQueueRef.current = moveQueueRef.current.then(async () => {
      try {
        await crmApi.moveDeal(activeId, targetStage, targetIndex);
        if (seq === moveSeqRef.current && !snapshotRef.current) {
          const refreshed = await crmApi.listDeals();
          if (seq === moveSeqRef.current && !snapshotRef.current) {
            setDealsByStage(groupDealsByStage(refreshed));
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not move deal. Changes were reverted.",
        );
        await recoverAfterMoveError(seq, snapshot);
      } finally {
        pendingMovesRef.current = Math.max(0, pendingMovesRef.current - 1);
      }
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveDeal(null);

    const activeId = parseDealId(active.id);
    const snapshot = snapshotRef.current;
    const origin = originRef.current;
    const originalDeal = originDealRef.current;
    snapshotRef.current = null;
    originRef.current = null;
    originDealRef.current = null;

    if (activeId === null || !snapshot || !origin) return;
    if (!over) {
      setDealsByStage(snapshot);
      return;
    }

    const currentMap = latestMapRef.current;
    const activeLoc = findDealLocation(currentMap, activeId);
    if (!activeLoc) {
      setDealsByStage(snapshot);
      return;
    }

    const outcome = resolveDragDrop(
      currentMap,
      activeId,
      activeLoc,
      event,
      originalDeal,
    );
    if (outcome.changed) {
      setDealsByStage(outcome.nextMap);
    }

    if (
      outcome.targetStage === origin.stage &&
      outcome.targetIndex === origin.index
    ) {
      setDealsByStage(snapshot);
      return;
    }

    enqueueDealMove(
      activeId,
      outcome.targetStage,
      outcome.targetIndex,
      snapshot,
    );
  }

  return (
    <AppShell
      title="Pipeline"
      subtitle="Drag cards across stages or reorder within any column."
      error={error}
      onRetry={() => {
        void load();
      }}
      actions={
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setAddStage("New");
            setAddOpen(true);
          }}
        >
          Add deal
        </button>
      }
    >
      <PipelineMeterBar dealsByStage={dealsByStage} />

      <DndContext
        sensors={sensors}
        collisionDetection={kanbanCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <section className="pipeline-board" aria-label="Six stage columns">
          {DEAL_STAGES.map((stage) => (
            <PipelineColumn
              key={stage}
              stage={stage}
              deals={dealsByStage[stage]}
              onAddDeal={(chosen) => {
                setAddStage(chosen);
                setAddOpen(true);
              }}
            />
          ))}
        </section>

        <DragOverlay>
          {activeDeal ? (
            <article className="deal-card overlay">
              <DealCardContent deal={activeDeal} isOverlay />
            </article>
          ) : null}
        </DragOverlay>
      </DndContext>

      <DealFormModal
        open={addOpen}
        defaultStage={addStage}
        organizations={organizations}
        contacts={contacts}
        onClose={() => setAddOpen(false)}
        onSave={async (payload) => {
          await crmApi.createDeal(payload);
          await load();
        }}
      />
    </AppShell>
  );
}
