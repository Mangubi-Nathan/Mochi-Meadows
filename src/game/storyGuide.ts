/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { T } from './constants';
import type { NPC, Quest, QuestItem, Town, HollowCreature, Ring } from './engine';

export interface CollectibleLike {
  x: number;
  y: number;
  got?: boolean | number;
}

export interface StoryGuideStepDef {
  id: string;
  title: string;
  detail: string;
  kind: 'npc' | 'town' | 'quest' | 'portal' | 'collect' | 'finale';
  targetName?: string;
  layer: number;
  realmName: string;
  icon: string;
  color: string;
}

export interface StoryGuideChapterDef {
  num: number;
  realmName: string;
  primaryNpc: string;
  primaryTown: string;
  directionHint: string;
  layer: number;
  icon: string;
  color: string;
  summary: string;
  openWorldNote: string;
  nextChapterTease: string;
  steps: StoryGuideStepDef[];
}

export interface EvaluatedStoryStep {
  id: string;
  title: string;
  detail: string;
  icon: string;
  color: string;
  kind: StoryGuideStepDef['kind'];
  targetName?: string;
  layer: number;
  realmName: string;
  done: boolean;
  active: boolean;
}

export interface EvaluatedChapterGuide {
  num: number;
  realmName: string;
  primaryNpc: string;
  primaryTown: string;
  directionHint: string;
  openWorldNote: string;
  nextChapterTease: string;
  steps: EvaluatedStoryStep[];
  completedCount: number;
  totalCount: number;
  activeStep: EvaluatedStoryStep | null;
}

export interface StoryWorldSnapshot {
  npcs: NPC[];
  towns: Town[];
  quests: Quest[];
  questItems: QuestItem[];
  hollows: HollowCreature[];
  rings: Ring[];
  stars: CollectibleLike[];
  pearls: CollectibleLike[];
  feathers: CollectibleLike[];
  glowSpores: CollectibleLike[];
  moonNotes: CollectibleLike[];
  glowdeepPortal?: { x: number; y: number; open?: boolean } | null;
  moonGatePortal?: { x: number; y: number; open?: boolean } | null;
  visitedGlowdeep: boolean;
  visitedMoonRoad: boolean;
  playerMoonroad: boolean;
  lullabyDone: boolean;
  currentChapter: number;
}

export interface StoryCompassTarget {
  id: string;
  x: number;
  y: number;
  layer: number;
  label: string;
  icon: string;
  color: string;
  npcName?: string;
  realmName: string;
  isCrossLayer?: boolean;
  portalHint?: string;
  stepTitle?: string;
  stepDetail?: string;
}

export const STORY_GUIDE_CHAPTERS: StoryGuideChapterDef[] = [
  {
    num: 1,
    realmName: 'Sunlit Meadow',
    primaryNpc: 'Pip',
    primaryTown: 'Willowbrook',
    directionHint: 'Right beside the Lantern Tree where you wake',
    layer: 0,
    icon: '🌼',
    color: '#ffd23f',
    summary: 'Wake beneath the Lantern Tree and meet Pip to begin your journey.',
    openWorldNote: 'You are free to wander the meadow first—the golden beacon will wait by Pip.',
    nextChapterTease: 'Next: Meet Captain Barnacle at Driftwood Dock (South Meadow).',
    steps: [
      {
        id: 'ch1-pip',
        title: 'Talk to Pip',
        detail: 'Speak with Pip near the Lantern Tree to hear about the Answering Note.',
        kind: 'npc',
        targetName: 'Pip',
        layer: 0,
        realmName: 'Sunlit Meadow',
        icon: '💬',
        color: '#ffd23f',
      },
    ],
  },
  {
    num: 2,
    realmName: 'Harbor Docks',
    primaryNpc: 'Captain Barnacle',
    primaryTown: 'Driftwood Dock',
    directionHint: 'South along the Meadow shore',
    layer: 0,
    icon: '⛵',
    color: '#7de0ff',
    summary: 'Carry Pip’s warm muffin south to Captain Barnacle and ready the Puddle II.',
    openWorldNote: 'You can also earn Captain Barnacle’s trust by befriending 2 islanders along the way.',
    nextChapterTease: 'Next: Head NW to Honeycomb Hills to meet Bumble for Verse 1.',
    steps: [
      {
        id: 'ch2-muffin',
        title: 'Accept Pip’s delivery',
        detail: 'Grab the Warm Cloud Muffin quest from Pip beside the Lantern Tree.',
        kind: 'npc',
        targetName: 'Pip',
        layer: 0,
        realmName: 'Sunlit Meadow',
        icon: '🧁',
        color: '#ffb74d',
      },
      {
        id: 'ch2-barnacle',
        title: 'Meet Captain Barnacle',
        detail: 'Follow the harbor path south to Driftwood Dock and speak with Captain Barnacle.',
        kind: 'npc',
        targetName: 'Captain Barnacle',
        layer: 0,
        realmName: 'Harbor Docks',
        icon: '⚓',
        color: '#7de0ff',
      },
    ],
  },
  {
    num: 3,
    realmName: 'Honeycomb Hills (NW)',
    primaryNpc: 'Bumble',
    primaryTown: 'Honeycomb Village',
    directionHint: 'Northwest from the Lantern Tree',
    layer: 0,
    icon: '🍯',
    color: '#ffc857',
    summary: 'Visit Honeycomb Village, help Bumble calm the hives, and restore Verse 1: Wake.',
    openWorldNote: 'Gather Star Gems freely on the road—they strengthen your journey across the NW hills.',
    nextChapterTease: 'Next: Travel SW to Tidepool Atoll to relight Tidbit’s lighthouse.',
    steps: [
      {
        id: 'ch3-town',
        title: 'Reach Honeycomb Village',
        detail: 'Travel northwest across the meadow into Honeycomb Hills.',
        kind: 'town',
        targetName: 'Honeycomb Village',
        layer: 0,
        realmName: 'Honeycomb Hills',
        icon: '🏘️',
        color: '#ffc857',
      },
      {
        id: 'ch3-bumble',
        title: 'Speak with Bumble',
        detail: 'Learn what is troubling the honeycombs and begin "The Troubled Honeycomb".',
        kind: 'npc',
        targetName: 'Bumble',
        layer: 0,
        realmName: 'Honeycomb Hills',
        icon: '🐝',
        color: '#ffd23f',
      },
      {
        id: 'ch3-nectar',
        title: 'Restore the hives',
        detail: 'Collect Wildflower Nectar for Bumble and turn it in to awaken Verse 1: Wake.',
        kind: 'quest',
        targetName: 'The Troubled Honeycomb',
        layer: 0,
        realmName: 'Honeycomb Hills',
        icon: '✨',
        color: '#ffd23f',
      },
    ],
  },
  {
    num: 4,
    realmName: 'Tidepool Atoll (SW)',
    primaryNpc: 'Tidbit',
    primaryTown: 'Tidepool Haven',
    directionHint: 'Southwest coast of the archipelago',
    layer: 0,
    icon: '🏮',
    color: '#7fe3c2',
    summary: 'Help Tidbit relight the Tidepool lighthouse and restore Verse 2.',
    openWorldNote: 'Sea Pearls along the shallow shoals are great bonuses while you explore the coast.',
    nextChapterTease: 'Next: Head South to Cinder Cradle to meet Ember.',
    steps: [
      {
        id: 'ch4-town',
        title: 'Reach Tidepool Haven',
        detail: 'Sail or walk southwest along the shore to Tidepool Atoll.',
        kind: 'town',
        targetName: 'Tidepool Haven',
        layer: 0,
        realmName: 'Tidepool Atoll',
        icon: '🏖️',
        color: '#7fe3c2',
      },
      {
        id: 'ch4-tidbit',
        title: 'Talk to Tidbit',
        detail: 'Meet Tidbit at the lighthouse and begin "Lighthouse Kindling".',
        kind: 'npc',
        targetName: 'Tidbit',
        layer: 0,
        realmName: 'Tidepool Atoll',
        icon: '💬',
        color: '#7de0ff',
      },
      {
        id: 'ch4-shards',
        title: 'Kindle the lighthouse',
        detail: 'Gather 3 Star Shards on the coast and return them to Tidbit for Verse 2.',
        kind: 'quest',
        targetName: 'Lighthouse Kindling',
        layer: 0,
        realmName: 'Tidepool Atoll',
        icon: '✨',
        color: '#ffd23f',
      },
    ],
  },
  {
    num: 5,
    realmName: 'Cinder Cradle (South)',
    primaryNpc: 'Ember',
    primaryTown: 'Cinder Spas',
    directionHint: 'South toward the warm volcanic springs',
    layer: 0,
    icon: '🔥',
    color: '#ff9666',
    summary: 'Warm the volcanic springs with Ember in Cinder Cradle and restore Verse 3.',
    openWorldNote: 'Soothing Hollows anywhere in the archipelago also strengthens your flame for this chapter.',
    nextChapterTease: 'Next: Travel SE to Mirror Fens to unlock Merfolk Form & underwater breathing!',
    steps: [
      {
        id: 'ch5-town',
        title: 'Visit Cinder Spas',
        detail: 'Head south to the steaming volcanic pools of Cinder Cradle.',
        kind: 'town',
        targetName: 'Cinder Spas',
        layer: 0,
        realmName: 'Cinder Cradle',
        icon: '🌋',
        color: '#ff9666',
      },
      {
        id: 'ch5-ember',
        title: 'Befriend Ember',
        detail: 'Speak with Ember at Cinder Spas to warm the springs and unlock Verse 3.',
        kind: 'npc',
        targetName: 'Ember',
        layer: 0,
        realmName: 'Cinder Cradle',
        icon: '🔥',
        color: '#ffab70',
      },
    ],
  },
  {
    num: 6,
    realmName: 'Mirror Fens (SE)',
    primaryNpc: 'Madame Mizzle',
    primaryTown: 'Lily Pavilion',
    directionHint: 'Southeast misty wetlands',
    layer: 0,
    icon: '🧜',
    color: '#64e8d8',
    summary: 'Meet Madame Mizzle at Lily Pavilion to restore Verse 4 and unlock Merfolk Form.',
    openWorldNote: 'Completing this chapter unseals the Silver Moon Gate AND unlocks underwater breathing & Drowned Choir spells!',
    nextChapterTease: 'Next: The Silver Moon Gate opens! Meet Penny & Quill in Aurora Reach (NE).',
    steps: [
      {
        id: 'ch6-town',
        title: 'Reach Lily Pavilion',
        detail: 'Follow the misty paths southeast into Mirror Fens.',
        kind: 'town',
        targetName: 'Lily Pavilion',
        layer: 0,
        realmName: 'Mirror Fens',
        icon: '🪷',
        color: '#64e8d8',
      },
      {
        id: 'ch6-mizzle',
        title: 'Meet Madame Mizzle',
        detail: 'Speak with Madame Mizzle to recover Verse 4 and awaken your Merfolk lineage.',
        kind: 'npc',
        targetName: 'Madame Mizzle',
        layer: 0,
        realmName: 'Mirror Fens',
        icon: '🧜',
        color: '#64e8d8',
      },
    ],
  },
  {
    num: 7,
    realmName: 'Aurora Reach (NE)',
    primaryNpc: 'Penny and Quill',
    primaryTown: 'Aurora Station',
    directionHint: 'Northeast snowy peaks under the aurora',
    layer: 0,
    icon: '🌌',
    color: '#9db8ff',
    summary: 'Visit Aurora Station to reunite Penny & Quill and recover Verse 5.',
    openWorldNote: 'Now that you have Merfolk Form, feel free to dive the reefs with full underwater breathing anytime!',
    nextChapterTease: 'Next: Head North to Chime Canopy to ring the Great Bell with Bellamy.',
    steps: [
      {
        id: 'ch7-town',
        title: 'Reach Aurora Station',
        detail: 'Travel northeast to the northernlights outpost in Aurora Reach.',
        kind: 'town',
        targetName: 'Aurora Station',
        layer: 0,
        realmName: 'Aurora Reach',
        icon: '❄️',
        color: '#9db8ff',
      },
      {
        id: 'ch7-twins',
        title: 'Meet Penny and Quill',
        detail: 'Speak with the penguin twins at Aurora Station to restore Verse 5.',
        kind: 'npc',
        targetName: 'Penny and Quill',
        layer: 0,
        realmName: 'Aurora Reach',
        icon: '🐧',
        color: '#a8d0ff',
      },
    ],
  },
  {
    num: 8,
    realmName: 'Chime Canopy (North)',
    primaryNpc: 'Bellamy',
    primaryTown: 'Bellwood Treetops',
    directionHint: 'North highlands (or soar above to Cirrus Castle)',
    layer: 0,
    icon: '🔔',
    color: '#e6c36e',
    summary: 'Climb Chime Canopy to meet Bellamy and unseal the Glowdeep Portal.',
    openWorldNote: 'You can also fly through Rainbow Rings above Cirrus Castle using your Cloud Wings.',
    nextChapterTease: 'Next: Descend through the Glowdeep Portal beside the Lantern Tree!',
    steps: [
      {
        id: 'ch8-town',
        title: 'Reach Bellwood Treetops',
        detail: 'Travel north into the chiming forest canopy.',
        kind: 'town',
        targetName: 'Bellwood Treetops',
        layer: 0,
        realmName: 'Chime Canopy',
        icon: '🌲',
        color: '#9be09e',
      },
      {
        id: 'ch8-bellamy',
        title: 'Speak with Bellamy',
        detail: 'Ring the Great Bell with Bellamy to unlock Verse 6 and open the Glowdeep Portal.',
        kind: 'npc',
        targetName: 'Bellamy',
        layer: 0,
        realmName: 'Chime Canopy',
        icon: '🔔',
        color: '#e6c36e',
      },
    ],
  },
  {
    num: 9,
    realmName: 'Glowdeep Roots',
    primaryNpc: 'Lumi',
    primaryTown: 'Rooted Rest',
    directionHint: 'Enter the Glowdeep Portal beside the Lantern Tree',
    layer: 3,
    icon: '🍄',
    color: '#64f5c1',
    summary: 'Descend into Glowdeep Roots and cook the Soup of Remembering with Lumi.',
    openWorldNote: 'Glowdeep lies directly beneath the Lantern Tree—follow the glowing mint beacon.',
    nextChapterTease: 'Next: Step through the Silver Moon Gate to meet The Moon & Dusk.',
    steps: [
      {
        id: 'ch9-portal',
        title: 'Enter Glowdeep Roots',
        detail: 'Use the glowing Glowdeep Portal near the Lantern Tree.',
        kind: 'portal',
        targetName: 'glowdeep',
        layer: 3,
        realmName: 'Glowdeep Roots',
        icon: '🍄',
        color: '#64f5c1',
      },
      {
        id: 'ch9-lumi',
        title: 'Meet Lumi at Rooted Rest',
        detail: 'Speak with Lumi inside Glowdeep to start "Soup of Remembering".',
        kind: 'npc',
        targetName: 'Lumi',
        layer: 3,
        realmName: 'Glowdeep Roots',
        icon: '🥣',
        color: '#64f5c1',
      },
      {
        id: 'ch9-spores',
        title: 'Brew the Soup',
        detail: 'Collect 5 Glowcap Spores inside Glowdeep and return to Lumi for Verse 7.',
        kind: 'quest',
        targetName: 'Soup of Remembering',
        layer: 3,
        realmName: 'Glowdeep Roots',
        icon: '✨',
        color: '#8affda',
      },
    ],
  },
  {
    num: 10,
    realmName: 'The Moon Road',
    primaryNpc: 'The Moon',
    primaryTown: 'Moon’s Tea House',
    directionHint: 'Enter the Silver Moon Gate beside the Lantern Tree',
    layer: 4,
    icon: '🌙',
    color: '#c298ff',
    summary: 'Walk the star-lit Moon Road and share tea with The Moon and Dusk.',
    openWorldNote: 'Collect Moon Notes along the stone bridges to hear the full melody of the Silence.',
    nextChapterTease: 'Next: Head East to Dawn Spire Summit to gather with Aurelle.',
    steps: [
      {
        id: 'ch10-portal',
        title: 'Enter the Silver Moon Gate',
        detail: 'Step through the Silver Moon Gate beside the Lantern Tree.',
        kind: 'portal',
        targetName: 'moongate',
        layer: 4,
        realmName: 'Moon Road',
        icon: '🌙',
        color: '#c298ff',
      },
      {
        id: 'ch10-moon',
        title: 'Visit The Moon or Dusk',
        detail: 'Follow the starry walkway to Moon’s Tea House and speak with The Moon or Dusk.',
        kind: 'npc',
        targetName: 'The Moon',
        layer: 4,
        realmName: 'Moon Road',
        icon: '🍵',
        color: '#d4b8ff',
      },
    ],
  },
  {
    num: 11,
    realmName: 'Dawn Spire (East)',
    primaryNpc: 'Aurelle',
    primaryTown: 'Dawn Spire Summit',
    directionHint: 'Eastern coast leading up to Dawn Spire',
    layer: 0,
    icon: '🌅',
    color: '#ffb47b',
    summary: 'Journey east to Dawn Spire Summit and unite with Aurelle.',
    openWorldNote: 'Every friend you’ve met across all 5 realms cheers you on as you ascend.',
    nextChapterTease: 'Next: Sing the Dawn Duet finale!',
    steps: [
      {
        id: 'ch11-town',
        title: 'Reach Dawn Spire Summit',
        detail: 'Travel to the eastern shore and climb toward Dawn Spire Summit.',
        kind: 'town',
        targetName: 'Dawn Spire Summit',
        layer: 0,
        realmName: 'Dawn Spire',
        icon: '⛰️',
        color: '#ffb47b',
      },
      {
        id: 'ch11-aurelle',
        title: 'Meet Aurelle',
        detail: 'Speak with Aurelle at Dawn Spire to prepare the Dawn Duet.',
        kind: 'npc',
        targetName: 'Aurelle',
        layer: 0,
        realmName: 'Dawn Spire',
        icon: '🌅',
        color: '#ffd27a',
      },
    ],
  },
  {
    num: 12,
    realmName: 'Dawn Spire Summit',
    primaryNpc: 'Aurelle',
    primaryTown: 'Dawn Spire Summit',
    directionHint: 'Use "Sing the Dawn Duet" or speak with Aurelle / Wick / Lantern Tree',
    layer: 0,
    icon: '🎶',
    color: '#ffe082',
    summary: 'Sing the Lullaby and Reveille together to reconcile Dusk and Aurelle.',
    openWorldNote: 'After the finale, Everlight Mode lets you wander all 5 realms freely forever.',
    nextChapterTease: 'All 12 chapters complete — Everlight Mode unlocked!',
    steps: [
      {
        id: 'ch12-duet',
        title: 'Sing the Dawn Duet',
        detail: 'Press "Sing the Dawn Duet" in your Quest Tracker or speak with Aurelle, Wick, or the Lantern Tree.',
        kind: 'finale',
        targetName: 'Aurelle',
        layer: 0,
        realmName: 'Dawn Spire Summit',
        icon: '🎶',
        color: '#ffe082',
      },
    ],
  },
];

export function getStoryGuideChapter(chapterNum: number): StoryGuideChapterDef {
  return (
    STORY_GUIDE_CHAPTERS.find((c) => c.num === chapterNum) ??
    STORY_GUIDE_CHAPTERS[0]
  );
}

function getNpcLayerSafe(npc: NPC): number {
  if (npc.moonroad) return 4;
  if (npc.glowdeep) return 3;
  if (npc.sky) return 2;
  if (npc.sea) return 1;
  return 0;
}

export function evaluateChapterGuide(
  chapterNum: number,
  snap: StoryWorldSnapshot
): EvaluatedChapterGuide {
  const def = getStoryGuideChapter(chapterNum);
  const byName = (name?: string) => (name ? snap.npcs.find((n) => n.n === name) : undefined);
  const qByTitle = (title?: string) => (title ? snap.quests.find((q) => q.t === title) : undefined);
  const townVisited = (name?: string) => Boolean(name && snap.towns.some((t) => t.n === name && t.vis === 1));
  const chapterDone = snap.lullabyDone || snap.currentChapter > chapterNum;
  const friendsCount = snap.npcs.filter((n) => n.fr && !n.tree).length;
  const soothedCount = snap.hollows.filter((h) => h.soothed).length;
  const sporesGot = snap.glowSpores.filter((s) => s.got).length;

  const isStepDone = (step: StoryGuideStepDef): boolean => {
    if (chapterDone) return true;
    switch (step.id) {
      case 'ch1-pip': {
        const pip = byName('Pip');
        const pq = qByTitle('Pip’s Flying Muffins');
        return Boolean(pip?.met || pip?.h.some(Boolean) || pip?.fr || (pq && pq.st >= 1));
      }
      case 'ch2-muffin': {
        const pq = qByTitle('Pip’s Flying Muffins');
        const barnacle = byName('Captain Barnacle');
        return Boolean((pq && pq.st >= 1) || barnacle?.met || barnacle?.fr || friendsCount >= 2);
      }
      case 'ch2-barnacle': {
        const barnacle = byName('Captain Barnacle');
        const pq = qByTitle('Pip’s Flying Muffins');
        return Boolean((pq && pq.st >= 2) || barnacle?.met || barnacle?.fr || friendsCount >= 2);
      }
      case 'ch3-town':
        return townVisited('Honeycomb Village') || townVisited('Wildflower Mill') || Boolean(byName('Bumble')?.met);
      case 'ch3-bumble': {
        const bq = qByTitle('The Troubled Honeycomb');
        return Boolean(byName('Bumble')?.met || (bq && bq.st >= 1));
      }
      case 'ch3-nectar': {
        const bq = qByTitle('The Troubled Honeycomb');
        return Boolean(bq?.st === 3 || byName('Bumble')?.fr);
      }
      case 'ch4-town':
        return townVisited('Tidepool Haven') || townVisited('Starfish Shallows') || Boolean(byName('Tidbit')?.met);
      case 'ch4-tidbit': {
        const tq = qByTitle('Lighthouse Kindling');
        return Boolean(byName('Tidbit')?.met || (tq && tq.st >= 1));
      }
      case 'ch4-shards': {
        const tq = qByTitle('Lighthouse Kindling');
        return Boolean(tq?.st === 3 || byName('Tidbit')?.fr);
      }
      case 'ch5-town':
        return townVisited('Cinder Spas') || Boolean(byName('Ember')?.met);
      case 'ch5-ember':
        return Boolean(byName('Ember')?.met || byName('Ember')?.fr || soothedCount >= 3);
      case 'ch6-town':
        return townVisited('Lily Pavilion') || Boolean(byName('Madame Mizzle')?.met);
      case 'ch6-mizzle':
        return Boolean(byName('Madame Mizzle')?.met || byName('Madame Mizzle')?.fr || soothedCount >= 4);
      case 'ch7-town':
        return townVisited('Aurora Station') || Boolean(byName('Penny and Quill')?.met);
      case 'ch7-twins':
        return Boolean(byName('Penny and Quill')?.met || byName('Penny and Quill')?.fr || snap.visitedMoonRoad);
      case 'ch8-town':
        return townVisited('Bellwood Treetops') || Boolean(byName('Bellamy')?.met);
      case 'ch8-bellamy':
        return Boolean(byName('Bellamy')?.met || byName('Bellamy')?.fr);
      case 'ch9-portal':
        return snap.visitedGlowdeep || townVisited('Rooted Rest') || Boolean(byName('Lumi')?.met);
      case 'ch9-lumi': {
        const lq = qByTitle('Soup of Remembering');
        return Boolean(byName('Lumi')?.met || (lq && lq.st >= 1));
      }
      case 'ch9-spores': {
        const lq = qByTitle('Soup of Remembering');
        return Boolean(lq?.st === 3 || byName('Lumi')?.fr || sporesGot >= 5);
      }
      case 'ch10-portal':
        return snap.visitedMoonRoad || snap.playerMoonroad || townVisited('Moon’s Tea House');
      case 'ch10-moon':
        return Boolean(
          byName('The Moon')?.met ||
            byName('Dusk')?.met ||
            byName('The Moon')?.fr ||
            byName('Dusk')?.fr
        );
      case 'ch11-town':
        return townVisited('Dawn Spire Summit') || Boolean(byName('Aurelle')?.met);
      case 'ch11-aurelle':
        return Boolean(byName('Aurelle')?.met || byName('Aurelle')?.fr);
      case 'ch12-duet':
        return snap.lullabyDone;
      default:
        return false;
    }
  };

  let assignedActive = false;
  const isCurrentChapter = !snap.lullabyDone && snap.currentChapter === chapterNum;
  const steps: EvaluatedStoryStep[] = def.steps.map((s) => {
    const done = isStepDone(s);
    const active = !done && !assignedActive && (isCurrentChapter || chapterNum < snap.currentChapter);
    if (active) assignedActive = true;
    return {
      id: s.id,
      title: s.title,
      detail: s.detail,
      icon: s.icon,
      color: s.color,
      kind: s.kind,
      targetName: s.targetName,
      layer: s.layer,
      realmName: s.realmName,
      done,
      active,
    };
  });

  // Ensure the active chapter always highlights at least one step if none was marked done/active
  if (isCurrentChapter && !assignedActive && steps.length > 0) {
    const firstUndone = steps.find((s) => !s.done) ?? steps[steps.length - 1];
    firstUndone.active = true;
  }

  const completedCount = steps.filter((s) => s.done).length;
  const activeStep = steps.find((s) => s.active) ?? steps.find((s) => !s.done) ?? null;

  return {
    num: def.num,
    realmName: def.realmName,
    primaryNpc: def.primaryNpc,
    primaryTown: def.primaryTown,
    directionHint: def.directionHint,
    openWorldNote: def.openWorldNote,
    nextChapterTease: def.nextChapterTease,
    steps,
    completedCount,
    totalCount: steps.length,
    activeStep,
  };
}

/**
 * Resolves the exact world coordinates and beacon metadata for the current
 * story step (or any chosen chapter). Automatically steers toward cross-layer
 * portals when the objective lives in Glowdeep or Moon Road.
 */
export function resolveStoryCompassTarget(
  chapterNum: number,
  snap: StoryWorldSnapshot,
  curLayer: number,
  px: number,
  py: number
): StoryCompassTarget | null {
  const guide = evaluateChapterGuide(chapterNum, snap);
  const step = guide.activeStep ?? guide.steps[guide.steps.length - 1];
  if (!step) return null;

  const wrapCrossLayer = (
    x: number,
    y: number,
    targetLayer: number,
    label: string,
    icon: string,
    color: string,
    realmName: string,
    npcName?: string
  ): StoryCompassTarget => {
    if (targetLayer === curLayer) {
      return {
        id: `story-ch${chapterNum}-${step.id}`,
        x,
        y,
        layer: targetLayer,
        label,
        icon,
        color,
        npcName,
        realmName,
        stepTitle: step.title,
        stepDetail: step.detail,
      };
    }
    if (targetLayer === 3 && curLayer === 0 && snap.glowdeepPortal) {
      return {
        id: `story-ch${chapterNum}-portal-gd`,
        x: snap.glowdeepPortal.x,
        y: snap.glowdeepPortal.y,
        layer: 0,
        label: `Glowdeep Portal → ${label}`,
        icon: '🍄',
        color: '#64f5c1',
        realmName: 'Glowdeep Roots',
        isCrossLayer: true,
        portalHint: 'Enter Glowdeep Portal by Lantern Tree',
        stepTitle: step.title,
        stepDetail: step.detail,
      };
    }
    if (targetLayer === 4 && curLayer === 0 && snap.moonGatePortal) {
      return {
        id: `story-ch${chapterNum}-portal-moon`,
        x: snap.moonGatePortal.x,
        y: snap.moonGatePortal.y,
        layer: 0,
        label: `Silver Moon Gate → ${label}`,
        icon: '🌙',
        color: '#c298ff',
        realmName: 'Moon Road',
        isCrossLayer: true,
        portalHint: 'Enter Silver Moon Gate by Lantern Tree',
        stepTitle: step.title,
        stepDetail: step.detail,
      };
    }
    return {
      id: `story-ch${chapterNum}-${step.id}`,
      x,
      y,
      layer: targetLayer,
      label,
      icon,
      color,
      npcName,
      realmName,
      isCrossLayer: true,
      portalHint: `Travel to ${realmName}`,
      stepTitle: step.title,
      stepDetail: step.detail,
    };
  };

  if (step.kind === 'portal') {
    if (step.targetName === 'glowdeep' && snap.glowdeepPortal) {
      return wrapCrossLayer(
        snap.glowdeepPortal.x,
        snap.glowdeepPortal.y,
        0,
        'Glowdeep Portal',
        '🍄',
        '#64f5c1',
        'Glowdeep Roots'
      );
    }
    if (step.targetName === 'moongate' && snap.moonGatePortal) {
      return wrapCrossLayer(
        snap.moonGatePortal.x,
        snap.moonGatePortal.y,
        0,
        'Silver Moon Gate',
        '🌙',
        '#c298ff',
        'Moon Road'
      );
    }
  }

  if (step.kind === 'quest' && step.targetName) {
    const q = snap.quests.find((item) => item.t === step.targetName);
    if (q) {
      const qNeed = q.n ?? 1;
      const readyToTurnIn = q.st === 2 || q.c >= qNeed;
      if (!readyToTurnIn && q.st === 1) {
        let bestItem: QuestItem | null = null;
        let bestD2 = Infinity;
        for (let i = 0; i < snap.questItems.length; i++) {
          const qi = snap.questItems[i];
          if (qi.got || qi.q.t !== q.t) continue;
          const sameL = qi.w === curLayer ? 1 : 20;
          const d2 = ((qi.x - px) * (qi.x - px) + (qi.y - py) * (qi.y - py)) * sameL;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestItem = qi;
          }
        }
        if (bestItem) {
          return wrapCrossLayer(
            bestItem.x,
            bestItem.y,
            bestItem.w,
            `${q.it || q.t} (${q.c}/${qNeed})`,
            '✨',
            step.color,
            step.realmName
          );
        }
        // Fallback to Glowcap Spores if on Glowdeep Soup quest
        if (q.t === 'Soup of Remembering') {
          let bestSpore: CollectibleLike | null = null;
          let bestD2Sp = Infinity;
          for (let i = 0; i < snap.glowSpores.length; i++) {
            const sp = snap.glowSpores[i];
            if (sp.got) continue;
            const d2 = (sp.x - px) * (sp.x - px) + (sp.y - py) * (sp.y - py);
            if (d2 < bestD2Sp) {
              bestD2Sp = d2;
              bestSpore = sp;
            }
          }
          if (bestSpore) {
            return wrapCrossLayer(
              bestSpore.x,
              bestSpore.y,
              3,
              `Glowcap Spore (${q.c}/${qNeed})`,
              '🍄',
              '#64f5c1',
              'Glowdeep Roots'
            );
          }
        }
      }
      const giver = snap.npcs.find((n) => n.n === (q.st === 1 && q.k === 'd' ? q.to || q.g : q.g));
      if (giver) {
        return wrapCrossLayer(
          giver.x,
          giver.y,
          getNpcLayerSafe(giver),
          readyToTurnIn ? `Return to ${giver.n}` : giver.n,
          readyToTurnIn ? '✦' : '💬',
          step.color,
          step.realmName,
          giver.n
        );
      }
    }
  }

  if ((step.kind === 'npc' || step.kind === 'finale') && step.targetName) {
    const npc =
      snap.npcs.find((n) => n.n === step.targetName) ??
      (step.targetName === 'The Moon' ? snap.npcs.find((n) => n.n === 'Dusk') : undefined);
    if (npc) {
      return wrapCrossLayer(
        npc.x,
        npc.y,
        getNpcLayerSafe(npc),
        step.kind === 'finale' ? `Sing with ${npc.n}` : `Meet ${npc.n}`,
        step.icon,
        step.color,
        step.realmName,
        npc.n
      );
    }
  }

  if (step.kind === 'town' && step.targetName) {
    const tw = snap.towns.find((t) => t.n === step.targetName);
    if (tw) {
      return wrapCrossLayer(
        tw.x * T + T / 2,
        tw.y * T + T / 2,
        tw.w,
        tw.n,
        step.icon,
        step.color,
        step.realmName
      );
    }
  }

  // Fallback to primary NPC of the chapter
  const primaryNpc = snap.npcs.find((n) => n.n === guide.primaryNpc);
  if (primaryNpc) {
    return wrapCrossLayer(
      primaryNpc.x,
      primaryNpc.y,
      getNpcLayerSafe(primaryNpc),
      primaryNpc.n,
      step.icon,
      step.color,
      guide.realmName,
      primaryNpc.n
    );
  }
  const primaryTown = snap.towns.find((t) => t.n === guide.primaryTown);
  if (primaryTown) {
    return wrapCrossLayer(
      primaryTown.x * T + T / 2,
      primaryTown.y * T + T / 2,
      primaryTown.w,
      primaryTown.n,
      step.icon,
      step.color,
      guide.realmName
    );
  }
  return null;
}
