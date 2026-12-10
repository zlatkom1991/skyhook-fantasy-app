import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Header, Sheet } from '@/components/lineup/picks';
import { AppText, Button } from '@/components/ui';
import type { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import { ART } from '@/shared/art';
import { boostersFor, type BoosterEntry } from '@/shared/features/lineup/booster-catalog';
import type { BoostCard, Lineup } from '@/shared/features/lineup/types';
import { colors, radius } from '@/lib/theme';

type Editor = ReturnType<typeof useLineupEditor>;

const ACTIVE = '#4ade80';

/**
 * The boosters this team can play, as the site's phone tab shows them:
 * four to a row, the one on this round marked, the spent ones last and
 * grayed, one set for another round with that round. A tap opens it.
 */
export function BoosterGrid({
  editor,
  lineup,
  onOpen,
}: {
  editor: Editor;
  lineup: Lineup;
  onOpen: (card: BoostCard) => void;
}) {
  const t = useTranslations('TeamLineup');
  const active = editor.draft.boostCardActivated;
  const cards = playable(editor, lineup);

  return (
    <View style={styles.grid}>
      {cards.map((entry) => {
        const isActive = entry.key === active;
        const used = lineup.used_boost_cards.includes(entry.key);
        const pending = lineup.pending_boost_cards?.[entry.key];
        return (
          <Pressable
            key={entry.key}
            accessibilityRole="button"
            onPress={() => onOpen(entry.key)}
            style={[styles.tile, isActive && styles.tileActive, used && { opacity: 0.35 }]}>
            <Image source={ART[entry.image]} style={styles.tileImage} contentFit="contain" />
            <AppText size={10} weight="semibold" numberOfLines={1} style={{ textAlign: 'center' }}>
              {t(`boostShortNames.${entry.key}`)}
            </AppText>
            {pending !== undefined && !isActive ? (
              <View style={styles.badge}>
                <AppText size={9} weight="bold">
                  {t('boosterRoundBadge', { round: pending })}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A booster's sheet: what it does, and playing it this round (or taking
 * it back). Once spent, or set for another round, it can't be played; and
 * once the round is under way none can change.
 */
export function BoosterSheet({
  editor,
  lineup,
  card,
  roundLocked,
  readOnly,
  onClose,
}: {
  editor: Editor;
  lineup: Lineup;
  card: BoostCard | null;
  roundLocked: boolean;
  readOnly: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('TeamLineup');
  const entry = card ? playable(editor, lineup).find((item) => item.key === card) : undefined;
  const isActive = card !== null && card === editor.draft.boostCardActivated;
  const used = card !== null && lineup.used_boost_cards.includes(card);
  const pending = card !== null ? lineup.pending_boost_cards?.[card] : undefined;
  const locked = roundLocked || readOnly;

  return (
    <Sheet visible={Boolean(entry)} onClose={onClose}>
      {entry && card ? (
        <>
          <Header entry={entry} title={t(entry.nameKey)} text={t(entry.descriptionKey)}>
            {entry.detailKeys.map((key) => (
              <AppText key={key} size={14}>
                {`• ${t(key)}`}
              </AppText>
            ))}
          </Header>
          <Button
            label={
              isActive
                ? t('deactivateBooster')
                : used
                  ? t('boosterAlreadyUsed')
                  : pending !== undefined
                    ? t('boosterSetInRound', { round: pending })
                    : t('activateBooster')
            }
            variant={isActive ? 'secondary' : 'primary'}
            disabled={locked || (!isActive && (used || pending !== undefined))}
            onPress={() => {
              editor.setBooster(isActive ? null : card);
              onClose();
            }}
          />
          {locked ? (
            <AppText tone="muted" size={13}>
              {t('boostersLockedNotice')}
            </AppText>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

// As the site's rail: the team's boosters (no Mastermind without a coach),
// one its league leaves out hidden, the spent ones last.
function playable(editor: Editor, lineup: Lineup): BoosterEntry[] {
  const copies = editor.rules?.boosters;
  const active = editor.draft.boostCardActivated;
  return boostersFor(editor.hasCoach)
    .filter(
      (entry) =>
        copies === undefined ||
        (copies[entry.key] ?? 0) > 0 ||
        entry.key === active ||
        lineup.used_boost_cards.includes(entry.key) ||
        lineup.pending_boost_cards?.[entry.key] !== undefined,
    )
    .sort(
      (a, b) => Number(lineup.used_boost_cards.includes(a.key)) - Number(lineup.used_boost_cards.includes(b.key)),
    );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  tile: {
    width: '25%',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tileActive: { borderColor: ACTIVE, backgroundColor: 'rgba(74, 222, 128, 0.12)' },
  tileImage: { width: 52, height: 52 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 8,
    backgroundColor: colors.highlight,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
});
