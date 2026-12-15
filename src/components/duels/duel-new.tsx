import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Swish } from '@/components/challenges/challenge-card';
import { AppText, Button, Section } from '@/components/ui';
import { DUEL_POINTS, STAKES } from '@/shared/features/duels/divisions';
import type { DuelsOverview, DuelStake } from '@/shared/features/duels/types';
import { colors, radius } from '@/lib/theme';
import { GOLD } from './duel-parts';

export type NewDuelWay = 'quick' | 'open';

/** A row of choices, one picked (the site's section tabs). */
export function Chips<T extends string | number>({
  label,
  options,
  picked,
  onPick,
  render,
}: {
  label: string;
  options: T[];
  picked: T;
  onPick: (value: T) => void;
  render: (value: T) => ReactNode;
}) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.chips}>
      {options.map((option) => {
        const on = option === picked;
        return (
          <Pressable
            key={String(option)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onPick(option)}
            style={[styles.chip, on && styles.chipOn]}>
            {render(option)}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A stake as a chip says it: its Swish, or "No stake". */
export function StakeChip({ stake }: { stake: number }) {
  const t = useTranslations('Duels.card');
  return stake > 0 ? (
    <Swish amount={stake} size={13} />
  ) : (
    <AppText weight="semibold" size={12}>
      {t('noStake')}
    </AppText>
  );
}

/** One way into a duel: a radio card saying what happens. */
function Way({
  checked,
  onPick,
  title,
  text,
  extra,
}: {
  checked: boolean;
  onPick: () => void;
  title: string;
  text: string;
  extra: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      onPress={onPick}
      style={[styles.way, checked && styles.wayOn]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={[styles.radio, checked && styles.radioOn]} />
        <AppText weight="bold" size={14.5}>
          {title}
        </AppText>
      </View>
      <AppText size={12.5} tone="muted" style={{ lineHeight: 18 }}>
        {text}
      </AppText>
      <AppText size={12} tone="faint">
        {extra}
      </AppText>
    </Pressable>
  );
}

/** A label over its value, two a row. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.fact}>
      <AppText size={11} tone="faint" numberOfLines={1}>
        {label}
      </AppText>
      {typeof children === 'string' ? (
        <AppText weight="bold" size={14}>
          {children}
        </AppText>
      ) : (
        children
      )}
    </View>
  );
}

/**
 * Starting a duel (the site's card): the stake, then how (matched with a
 * manager near your level, or put on the board), what it's worth, and one
 * button doing what you picked. After the lock, when it opens again.
 */
export function NewDuelCard({
  data,
  stake,
  onStake,
  way,
  onWay,
  onGo,
}: {
  data: DuelsOverview;
  stake: DuelStake;
  onStake: (stake: DuelStake) => void;
  way: NewDuelWay;
  onWay: (way: NewDuelWay) => void;
  onGo: () => void;
}) {
  const t = useTranslations('Duels.newDuel');
  const open = data.round?.open ?? false;
  const limit = data.limit;
  const left = limit ? Math.max(0, limit.max - limit.used) : 0;
  const waiting = data.waiting[String(stake)] ?? 0;

  if (!open) {
    return (
      <Section title={t('title')}>
        <AppText size={14} tone="muted">
          {t('closed')}
        </AppText>
        <View style={styles.facts}>
          <Fact label={t('balance')}>
            <Swish amount={data.balance} size={14} />
          </Fact>
          <Fact label={t('duelsLeft')}>{limit ? String(limit.max) : '—'}</Fact>
        </View>
      </Section>
    );
  }

  return (
    <Section title={t('title')} meta={limit ? (left > 0 ? t('left', { left, max: limit.max }) : t('full')) : undefined}>
      <AppText weight="semibold" size={12} tone="faint">
        {t('stake')}
      </AppText>
      <Chips label={t('stake')} options={STAKES} picked={stake} onPick={onStake} render={(value) => <StakeChip stake={value} />} />

      <AppText weight="semibold" size={12} tone="faint">
        {t('how')}
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('how')} style={{ gap: 8 }}>
        <Way
          checked={way === 'quick'}
          onPick={() => onWay('quick')}
          title={t('quickTitle')}
          text={t('quickText')}
          extra={t('waiting', { count: waiting })}
        />
        <Way
          checked={way === 'open'}
          onPick={() => onWay('open')}
          title={t('boardTitle')}
          text={t('boardText')}
          extra={t('onBoard', { count: data.board.length })}
        />
      </View>

      <View style={styles.facts}>
        <Fact label={t('winPays')}>{stake > 0 ? <Swish amount={stake * 2} plus size={14} /> : t('pointsOnly')}</Fact>
        <Fact label={t('points')}>{t('pointsValue', { win: DUEL_POINTS.win, loss: DUEL_POINTS.loss })}</Fact>
        <Fact label={t('balance')}>
          <Swish amount={data.balance} size={14} />
        </Fact>
        <Fact label={t('duelsLeft')}>{limit ? `${left} / ${limit.max}` : '—'}</Fact>
      </View>

      <Button
        label={`${way === 'quick' ? t('find') : t('post')}${stake > 0 ? ` · ${stake}` : ''}`}
        disabled={left === 0 || data.balance < stake}
        onPress={onGo}
      />
      <AppText size={12} tone="faint">
        {t('note')}
      </AppText>
    </Section>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.05)' },
  chip: { flex: 1, height: 34, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: 'rgba(255,255,255,0.12)' },
  way: {
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.row,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  wayOn: { borderColor: 'rgba(233,204,122,0.6)', backgroundColor: 'rgba(233,204,122,0.07)' },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)' },
  radioOn: { borderWidth: 5, borderColor: GOLD },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fact: {
    flexBasis: '48%',
    flexGrow: 1,
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
});
