// mobile/src/screens/MyWorkoutsScreen.js
// ─────────────────────────────────────────────────────────────
// The Workouts tab: client/src/pages/MyWorkoutsPage.jsx with the phone rules of its CSS
// module (max-width 600px). Saved routines, the "..." menu, the delete confirm sheet, the
// create modal, starter templates and the toast.
//
// Layering, ported as is (KNOWN_BUGS #16): on the web the toast, the confirm sheet, the create
// modal and the menu backdrop are position: fixed inside the tab pane, and the pane's
// `will-change: translate` makes it their containing block. So they sit below the top bar and
// the tab bar (the tab bar hides the bottom of the sheet and the modal), and they are placed
// against the top of the pane's scrolled content: with the page scrolled they move up with
// it. Here they live in `paneLayer`, an absolute box at the top of the scroll content with
// the pane's height.
//
// Network errors, ported as is (KNOWN_BUGS #17): the web's authFetch throws when the server
// cannot be reached and these handlers have no catch, so Create stays on "Creating...",
// Start stays on "···", the template buttons stay disabled and no toast appears. The catches
// below only swallow the rejection (no unhandled-promise warning) and keep those states.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurTargetView, BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { CheckCircle, MoreHorizontal, Play, Plus, Zap } from 'lucide-react-native';
import ConfirmSheet from '../components/ConfirmSheet';
import Toast from '../components/Toast';
import { fetchRoutine, fetchTemplates } from '../api/routines';
import { useRoutines } from '../hooks/useRoutines';
import { useTabs } from '../hooks/useTabs';
import { useToast } from '../hooks/useToast';
import { stub } from '../lib/stub';
import {
  colors, easings, em, fonts, layout, lh, radii, shadows, spacing, textReset,
} from '../theme';

const openRoutine = id => router.push(`/workouts/${id}`);

// ─────────────────────────────────────────────────────────────
// Skeleton: 3 cards, lines pulse 0.3 <-> 0.7 over 1.4 s (ease each way); the short line
// starts 0.2 s later and is fully opaque until then (no fill-mode on the web's animation)
// ─────────────────────────────────────────────────────────────

function useShimmer(delay) {
  const opacity = useSharedValue(delay ? 1 : 0.3);
  useEffect(() => {
    const loop = withRepeat(withSequence(
      withTiming(0.7, { duration: 700, easing: easings.ease }),
      withTiming(0.3, { duration: 700, easing: easings.ease }),
    ), -1);
    opacity.value = delay
      ? withDelay(delay, withSequence(withTiming(0.3, { duration: 0 }), loop))
      : loop;
  }, [delay, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
}

function Skeleton() {
  const line  = useShimmer(0);
  const short = useShimmer(200);
  return (
    <>
      {[0, 1, 2].map(i => (
        <View key={i} style={styles.skeletonCard}>
          <Animated.View style={[styles.skeletonLine, line]} />
          <Animated.View style={[styles.skeletonLine, styles.skeletonLineShort, short]} />
        </View>
      ))}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// WorkoutCard
// ─────────────────────────────────────────────────────────────

function WorkoutCard({ routine, onOpen, onStart, onMenu }) {
  const [starting, setStarting] = useState(false);
  const menuBtnRef = useRef(null);

  const estMins = routine.item_count > 0
    ? Math.max(5, Math.round(routine.item_count * 4 / 5) * 5) + 15
    : null;
  // The last-updated date (.cardUpdated) is display: none at phone widths, so it is not drawn.

  async function handleStart() {
    setStarting(true);
    try {
      await onStart(routine.id);
    } catch {
      return;   // the web's rejection escapes here: the button stays on "···" (KNOWN_BUGS #17)
    }
    setStarting(false);
  }

  const startDisabled = starting || routine.item_count === 0;

  return (
    <Pressable style={styles.card} onPress={() => onOpen(routine.id)}>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>{routine.name}</Text>
        {routine.description ? (
          <Text style={styles.cardDesc} numberOfLines={1}>{routine.description}</Text>
        ) : null}
        <View style={styles.cardMeta}>
          <View style={styles.cardCount}>
            <Text style={styles.cardCountText}>
              {routine.item_count} {routine.item_count === 1 ? 'exercise' : 'exercises'}
            </Text>
          </View>
          {estMins ? <Text style={styles.cardDuration}>~{estMins} min</Text> : null}
        </View>
      </View>

      {/* Start + menu: taps here never open the card (the web stops propagation) */}
      <Pressable style={styles.cardActions} accessible={false}>
        <Pressable
          style={[styles.startBtn, startDisabled && styles.startBtnDisabled]}
          onPress={handleStart}
          disabled={startDisabled}
          accessibilityRole="button"
          accessibilityLabel="Start workout"
        >
          {starting ? (
            <Text style={styles.startBtnText}>···</Text>
          ) : (
            <>
              <Play size={13} strokeWidth={2.5} color={colors.accent} />
              <Text style={[styles.startBtnText, styles.startBtnLabel]}>Start</Text>
            </>
          )}
        </Pressable>

        <Pressable
          ref={menuBtnRef}
          style={styles.menuBtn}
          onPress={() => onMenu(routine, menuBtnRef.current)}
          accessibilityRole="button"
          accessibilityLabel="More options"
        >
          <MoreHorizontal size={18} strokeWidth={2} color={colors.textMuted} />
        </Pressable>
      </Pressable>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────
// Card menu (Log as done / Duplicate / Delete), right-aligned 6px under the "..." button
// ─────────────────────────────────────────────────────────────

function CardMenu({ top, right, routine, logAsDoneLoading, onLogAsDone, onDuplicate, onDelete }) {
  const logDisabled = logAsDoneLoading || routine.item_count === 0;
  return (
    <View style={[styles.menu, { top, right }]}>
      <Pressable
        style={[styles.menuItem, logDisabled && styles.menuItemLogDisabled]}
        onPress={onLogAsDone}
        disabled={logDisabled}
      >
        {logAsDoneLoading ? (
          <Text style={[styles.menuItemText, styles.menuItemLog]}>Loading…</Text>
        ) : (
          <>
            <CheckCircle size={14} color={colors.accent} />
            <Text style={[styles.menuItemText, styles.menuItemLog]}>Log as done</Text>
          </>
        )}
      </Pressable>
      <View style={styles.menuDivider} />
      <Pressable style={styles.menuItem} onPress={onDuplicate}>
        <Text style={styles.menuItemText}>Duplicate</Text>
      </Pressable>
      <Pressable style={styles.menuItem} onPress={onDelete}>
        <Text style={[styles.menuItemText, styles.menuItemDanger]}>Delete</Text>
      </Pressable>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// TemplateCard
// ─────────────────────────────────────────────────────────────

function TemplateCard({ template, onUse, loading }) {
  return (
    <View style={styles.templateCard}>
      <View style={styles.templateText}>
        <Text style={styles.templateName}>{template.name}</Text>
        <Text style={styles.templateDesc}>{template.description}</Text>
      </View>
      <Pressable
        style={[styles.templateBtn, loading && styles.templateBtnDisabled]}
        onPress={() => onUse(template.id)}
        disabled={loading}
        accessibilityRole="button"
      >
        <Text style={styles.templateBtnText}>Use</Text>
      </Pressable>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// CreateModal: name-only form. Phone layout: docked to the bottom with a 16px margin, top
// corners rounded, fading up over 200 ms. The backdrop blurs the page behind it.
// ─────────────────────────────────────────────────────────────

// How much of the box behind `ref` the keyboard covers, from React Native's keyboard events
// (the keyboard's top edge on screen). keyboard-controller's KeyboardAvoidingView did not lift
// the modal here (inside the scroll content), so the cover is measured directly.
function useKeyboardCover(ref) {
  const [cover, setCover] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => {
      const top = e.endCoordinates.screenY;
      ref.current?.measureInWindow((_x, y, _w, h) => setCover(Math.max(0, y + h - top)));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setCover(0));
    return () => { show.remove(); hide.remove(); };
  }, [ref]);
  return cover;
}

function CreateModal({ blurTarget, onClose, onCreate }) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState('');
  const [focused, setFocused] = useState(false);
  const boxRef = useRef(null);
  const keyboardCover = useKeyboardCover(boxRef);

  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = withTiming(1, { duration: 200, easing: easings.ease });
  }, [enter]);
  const modalStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 18 }],
  }));

  async function handleSubmit() {
    if (!name.trim()) { setErr('Give your workout a name'); return; }
    setBusy(true);
    let result;
    try {
      result = await onCreate(name.trim());
    } catch {
      return;   // the web's rejection escapes: "Creating…" stays (KNOWN_BUGS #17)
    }
    setBusy(false);
    if (result.error) { setErr(result.error); return; }
    onClose();
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <BlurView
        blurTarget={blurTarget}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={16}
        tint="dark"
        style={StyleSheet.absoluteFill}
      />
      <Pressable style={[StyleSheet.absoluteFill, styles.modalBackdrop]} onPress={onClose} accessible={false} />

      {/* Lifted by the part of the keyboard that covers this box, as the web's pane shrinks when
          the viewport resizes; the 16px margin stays inside. */}
      <View
        ref={boxRef}
        style={[styles.modalDock, { paddingBottom: spacing.md + keyboardCover }]}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[styles.modal, { paddingBottom: spacing.xl + insets.bottom }, modalStyle]}
          onStartShouldSetResponder={() => true}
          accessibilityViewIsModal
        >
          <Text style={styles.modalTitle}>New Workout</Text>
          <TextInput
            style={[
              styles.modalInput,
              focused && styles.modalInputFocus,
              err ? styles.modalInputErr : null,
            ]}
            placeholder="e.g. Push Day Heavy"
            placeholderTextColor={colors.uaPlaceholder}
            value={name}
            onChangeText={v => { setName(v); setErr(''); }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={handleSubmit}
            submitBehavior="submit"
            returnKeyType="go"
            autoFocus
            maxLength={150}
            selectionColor={colors.accent}
            cursorColor={colors.text}
          />
          {err ? <Text style={styles.modalErr}>{err}</Text> : null}
          <View style={styles.modalActions}>
            <Pressable style={styles.modalCancel} onPress={onClose} accessibilityRole="button">
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.modalCreate, busy && styles.modalCreateDisabled]}
              onPress={handleSubmit}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={styles.modalCreateText}>{busy ? 'Creating…' : 'Create'}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// "Before your first workout" banner
// ─────────────────────────────────────────────────────────────

function NewPlanBanner({ onDismiss }) {
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = withTiming(1, { duration: 300, easing: easings.slow });
  }, [enter]);
  const style = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 18 }],
  }));
  return (
    <Animated.View style={[styles.banner, style]}>
      <View style={styles.bannerBody}>
        <Text style={styles.bannerTitle}>Before your first workout</Text>
        <Text style={styles.bannerText}>
          Open each routine, tap any exercise, and set your starting weight, reps, and rest time.
          Getting these right from day one means every session tracks progress accurately.
        </Text>
      </View>
      <Pressable style={styles.bannerDismiss} onPress={onDismiss} accessibilityLabel="Dismiss">
        <Text style={styles.bannerDismissText}>×</Text>
      </Pressable>
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────
// MyWorkoutsScreen
// ─────────────────────────────────────────────────────────────

export default function MyWorkoutsScreen() {
  const insets = useSafeAreaInsets();
  const { locationState } = useTabs();
  const { routines, loading, error, create, remove, duplicate, fromTemplate } = useRoutines();

  const [showCreate,         setShowCreate]         = useState(false);
  const [templates,          setTemplates]          = useState([]);
  const [tplLoading,         setTplLoading]         = useState(false);
  const [toast,              showToast]             = useToast();
  // Read once at mount, like the web's useState(!!location.state?.newPlan): the tab pages are
  // mounted before onboarding asks for this tab, so it shows only when the page mounts fresh
  // on a request that carried the flag (KNOWN_BUGS #13).
  const [showBanner,         setShowBanner]         = useState(() => !!locationState?.newPlan);
  const [logAsDoneLoadingId, setLogAsDoneLoadingId] = useState(null);
  const [deleteTarget,       setDeleteTarget]       = useState(null);   // { id, name }
  const [menu,               setMenu]               = useState(null);   // { routine, top, right }
  const [paneHeight,         setPaneHeight]         = useState(0);

  const contentRef = useRef(null);
  const blurTarget = useRef(null);

  // Load templates once
  useEffect(() => {
    fetchTemplates()
      .then(r => r.json())
      .then(json => { if (json.success) setTemplates(json.data); })
      .catch(() => {});
  }, []);

  async function handleCreate(name) {
    const { data, error: err } = await create(name);
    if (data) openRoutine(data.id);
    return { error: err };
  }

  async function handleDuplicate(id) {
    try {
      const { data, error: err } = await duplicate(id);
      if (err) showToast('Could not duplicate');
      else showToast(`"${data.name}" created`);
    } catch {
      // network error: no toast on the web (KNOWN_BUGS #17)
    }
  }

  function handleDelete(id) {
    const r = routines.find(x => x.id === id);
    setDeleteTarget({ id, name: r?.name ?? '' });
  }

  async function confirmDelete() {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    try {
      const { error: err } = await remove(target.id);
      if (err) showToast('Could not delete');
      else showToast(`"${target.name}" deleted`);
    } catch {
      // network error: no toast on the web (KNOWN_BUGS #17)
    }
  }

  // Throws on a network error; WorkoutCard keeps "···" then, as the web does.
  async function handleStart(id) {
    const r = await fetchRoutine(id);
    const j = await r.json();
    if (!j.success) { showToast('Could not start workout'); return; }
    stub('My Workouts "Start" -> active workout', 'step 05');
  }

  async function handleLogAsDone(id) {
    setLogAsDoneLoadingId(id);
    try {
      const r = await fetchRoutine(id);
      const j = await r.json();
      if (!j.success) { showToast('Could not load workout'); return; }
      stub('My Workouts menu "Log as done" -> Log-as-Done sheet', 'step 06');
    } catch {
      // network error: the web shows nothing (KNOWN_BUGS #17)
    } finally {
      setLogAsDoneLoadingId(null);
    }
  }

  async function handleTemplate(tplId) {
    setTplLoading(true);
    let result;
    try {
      result = await fromTemplate(tplId);
    } catch {
      return;   // the web's rejection escapes: the "Use" buttons stay disabled (KNOWN_BUGS #17)
    }
    setTplLoading(false);
    if (result.error) { showToast('Could not create from template'); return; }
    openRoutine(result.data.id);
  }

  // The web's menu is absolute under its "..." button inside the card; here it is drawn in the
  // pane layer at the button's position in the scroll content.
  function openMenu(routine, button) {
    if (!button || !contentRef.current) return;
    button.measureLayout(contentRef.current, (x, y, w, h) => {
      contentRef.current.measure((_x, _y, contentWidth) => {
        setMenu({ routine, top: y + h + 6, right: contentWidth - (x + w) });
      });
    });
  }

  return (
    <ScrollView
      style={styles.pane}
      onLayout={e => setPaneHeight(e.nativeEvent.layout.height)}
      keyboardShouldPersistTaps="handled"
    >
      <View
        ref={contentRef}
        collapsable={false}
        style={{
          minHeight: paneHeight,
          paddingTop: layout.navbarHeight + insets.top + spacing.lg,
          paddingHorizontal: spacing.md,
          paddingBottom: layout.tabBarHeight + insets.bottom + spacing.lg,
        }}
      >
        <BlurTargetView ref={blurTarget} collapsable={false}>
          {/* ── Header ── */}
          <View style={styles.pageHeader}>
            <Text style={styles.title}>My Workouts</Text>
            <View style={styles.titleBar} />
            <Text style={styles.subtitle}>Your saved routines</Text>
            <View style={styles.headerBtns}>
              <Pressable style={styles.headerNewBtn} onPress={() => setShowCreate(true)}>
                <Plus size={13} strokeWidth={2.5} color={colors.textMuted} />
                <Text style={styles.headerNewText}>New</Text>
              </Pressable>
              <Pressable
                style={styles.headerAiBtn}
                onPress={() => stub('My Workouts "AI Generate" -> generate sheet / paywall', 'steps 11 and 13')}
              >
                <Zap size={13} strokeWidth={2.5} color={colors.accent} />
                <Text style={styles.headerAiText}>AI Generate</Text>
              </Pressable>
            </View>
          </View>

          {/* ── New plan banner ── */}
          {showBanner && <NewPlanBanner onDismiss={() => setShowBanner(false)} />}

          {/* ── States ── */}
          {loading && <Skeleton />}

          {error && !loading ? <Text style={styles.errorMsg}>{error}</Text> : null}

          {/* ── Workout list ── */}
          {!loading && !error && routines.length > 0 && (
            <View>
              {routines.map(r => (
                <WorkoutCard
                  key={r.id}
                  routine={r}
                  onOpen={openRoutine}
                  onStart={handleStart}
                  onMenu={openMenu}
                />
              ))}
            </View>
          )}

          {/* ── New workout button, below the list ── */}
          {!loading && !error && (
            <Pressable
              style={styles.newBtn}
              onPress={() => setShowCreate(true)}
            >
              <Plus size={15} strokeWidth={2.5} color={colors.accent} />
              <Text style={styles.newBtnText}>New Workout</Text>
            </Pressable>
          )}

          {/* ── Empty state ── */}
          {!loading && !error && routines.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No workouts yet</Text>
              <Text style={styles.emptyHint}>Create your first routine or start with a template</Text>
            </View>
          )}

          {/* ── Starter templates ── */}
          {!loading && templates.length > 0 && (
            <View style={styles.templatesSection}>
              <Text style={styles.sectionTitle}>
                {routines.length === 0 ? 'Start with a template' : 'Templates'}
              </Text>
              <View style={styles.templateGrid}>
                {templates.map(t => (
                  <TemplateCard key={t.id} template={t} onUse={handleTemplate} loading={tplLoading} />
                ))}
              </View>
            </View>
          )}
        </BlurTargetView>

        {/* ── The open menu (z 10 / 11 on the web, under the sheet, modal and toast). Its
            backdrop covers the pane's height from the top of the content, as the web's does. ── */}
        {menu && paneHeight > 0 && (
          <Pressable
            style={[styles.paneLayer, { height: paneHeight }]}
            onPress={() => setMenu(null)}
            accessible={false}
          />
        )}
        {menu && (
          <CardMenu
            top={menu.top}
            right={menu.right}
            routine={menu.routine}
            logAsDoneLoading={logAsDoneLoadingId === menu.routine.id}
            onLogAsDone={() => { handleLogAsDone(menu.routine.id); setMenu(null); }}
            onDuplicate={() => { handleDuplicate(menu.routine.id); setMenu(null); }}
            onDelete={() => { handleDelete(menu.routine.id); setMenu(null); }}
          />
        )}

        {/* ── Pane layer: the web's position: fixed children of the tab pane ── */}
        {paneHeight > 0 && (
          <View style={[styles.paneLayer, { height: paneHeight }]} pointerEvents="box-none">
            {deleteTarget && (
              <ConfirmSheet
                title={deleteTarget.name}
                message="Delete this workout? This cannot be undone."
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
              />
            )}

            {showCreate && (
              <View style={[styles.modalBox, { height: paneHeight }]}>
                <CreateModal
                  blurTarget={blurTarget}
                  onClose={() => setShowCreate(false)}
                  onCreate={handleCreate}
                />
              </View>
            )}

            {toast ? <Toast message={toast} bottom={layout.tabBarHeight + insets.bottom + 12} /> : null}
          </View>
        )}

      </View>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles: MyWorkoutsPage.module.css at phone width (values measured in Chrome at 384 px)
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  pane: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  paneLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },

  // ── Header ──
  pageHeader: {
    marginBottom: spacing.lg,
  },
  title: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 30,
    lineHeight: 28.5,
    letterSpacing: em(0.03, 30),
    color: colors.text,
  },
  titleBar: {
    width: 48,
    height: 3,
    backgroundColor: colors.accent,
    marginTop: 10,
    borderRadius: 2,
  },
  subtitle: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '500',
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: em(0.06, 13),
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginTop: 14,
  },
  headerBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  headerNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 100,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  headerNewText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 12.48,
    lineHeight: 16,
    letterSpacing: em(0.06, 12.48),
    color: colors.textMuted,
  },
  headerAiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentLine,
    borderRadius: 100,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  headerAiText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 12.48,
    lineHeight: 16,
    letterSpacing: em(0.06, 12.48),
    color: colors.accent,
  },

  // ── New workout button ──
  // The web's margin-top: 8px always collapses: into the last card's 8px bottom margin, or
  // into the header's 24px one in the empty state. So it adds nothing here.
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 52,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accentDashed,
    borderRadius: radii.sm,
    paddingHorizontal: 20,
  },
  newBtnText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: em(0.08, 16),
    color: colors.accent,
  },

  // ── Banner ──
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.bannerBg,
    borderWidth: 1,
    borderColor: colors.bannerBorder,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    borderRadius: radii.md,
    paddingTop: 16,
    paddingRight: 14,
    paddingBottom: 16,
    paddingLeft: 18,
    marginBottom: 24,
  },
  bannerBody: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  bannerTitle: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: 15,
    letterSpacing: em(0.04, 15),
    color: colors.accent,
  },
  bannerText: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: lh(13),
    color: colors.textMuted,
  },
  bannerDismiss: {
    paddingHorizontal: 4,
    marginTop: -2,
    opacity: 0.5,
  },
  // A <button> with no font-family: the system font
  bannerDismissText: {
    ...textReset,
    fontSize: 20,
    lineHeight: 20,
    color: colors.textMuted,
  },

  // ── Workout card ──
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    borderRadius: 10,
    paddingTop: 16,
    paddingRight: 14,
    paddingBottom: 16,
    paddingLeft: 18,
    marginBottom: 8,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  cardName: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 16,
    lineHeight: 17.6,
    letterSpacing: em(0.03, 16),
    color: colors.text,
  },
  cardDesc: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: lh(12),
    color: colors.textMuted,
    marginTop: 4,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  cardCount: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 2,
    paddingHorizontal: 10,
  },
  cardCountText: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    lineHeight: lh(11),
    letterSpacing: em(0.06, 11),
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  cardDuration: {
    ...textReset,
    fontFamily: fonts.body,
    fontWeight: '600',
    fontSize: 11,
    lineHeight: lh(11),
    letterSpacing: em(0.04, 11),
    color: colors.textMuted,
    opacity: 0.7,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    marginLeft: spacing.md,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentTint,
  },
  startBtnDisabled: {
    opacity: 0.3,
  },
  startBtnText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 12,
    lineHeight: 12,
    letterSpacing: em(0.05, 12),
    color: colors.accent,
  },
  // .startBtnLabel { position: relative; top: 1.75px }
  startBtnLabel: {
    top: 1.75,
  },
  menuBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: radii.sm,
  },

  // ── Card menu ──
  menu: {
    position: 'absolute',
    minWidth: 130,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: 4,
    boxShadow: shadows.card,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  menuItemLogDisabled: {
    opacity: 0.35,
  },
  menuItemText: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 17,
    color: colors.text,
  },
  menuItemLog: {
    color: colors.accent,
  },
  menuItemDanger: {
    color: colors.danger,
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },

  // ── Templates ──
  templatesSection: {
    marginTop: 48,
  },
  sectionTitle: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 22,
    lineHeight: 24.2,
    letterSpacing: em(0.04, 22),
    color: colors.textMuted,
    marginBottom: 16,
  },
  templateGrid: {
    gap: 10,
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  templateText: {
    flexShrink: 1,
  },
  templateName: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 16,
    lineHeight: 17.6,
    letterSpacing: em(0.03, 16),
    color: colors.text,
    marginBottom: 4,
  },
  templateDesc: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 16.5,
    color: colors.textMuted,
  },
  templateBtn: {
    flexShrink: 0,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  templateBtnDisabled: {
    opacity: 0.4,
  },
  templateBtnText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: em(0.08, 13),
    color: colors.accent,
  },

  // ── Empty state ──
  emptyState: {
    alignItems: 'center',
    gap: 12,
    paddingTop: 56,
    paddingBottom: 24,
  },
  emptyTitle: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: lh(22),
    letterSpacing: em(0.04, 22),
    color: colors.textMuted,
    textAlign: 'center',
  },
  emptyHint: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: lh(13),
    color: colors.textMuted,
    opacity: 0.6,
    textAlign: 'center',
  },

  // ── Create modal ──
  modalBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  modalBackdrop: {
    backgroundColor: colors.modalBackdrop,
  },
  modalDock: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    padding: spacing.md,
  },
  modal: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    boxShadow: shadows.card,
  },
  modalTitle: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 28,
    lineHeight: 30.8,
    letterSpacing: em(0.04, 28),
    color: colors.text,
    marginBottom: 20,
  },
  modalInput: {
    ...textReset,
    height: 48,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 15,
    paddingHorizontal: spacing.md,
    paddingVertical: 0,
  },
  modalInputFocus: {
    borderColor: colors.accent,
  },
  modalInputErr: {
    borderColor: colors.danger,
  },
  modalErr: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: lh(12),
    color: colors.danger,
    marginTop: 6,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  modalCancel: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  modalCancelText: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textMuted,
  },
  modalCreate: {
    flex: 2,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: radii.sm,
  },
  modalCreateDisabled: {
    opacity: 0.5,
  },
  modalCreateText: {
    ...textReset,
    fontFamily: fonts.display,
    fontSize: 17,
    letterSpacing: em(0.08, 17),
    color: colors.onAccent,
  },

  // ── Skeleton ──
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 20,
    marginBottom: 10,
    gap: 10,
  },
  skeletonLine: {
    height: 11,
    borderRadius: 3,
    backgroundColor: colors.surface2,
  },
  skeletonLineShort: {
    width: '45%',
  },

  // ── Error ──
  errorMsg: {
    ...textReset,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: lh(14),
    color: colors.danger,
    textAlign: 'center',
    paddingVertical: 40,
  },
});
