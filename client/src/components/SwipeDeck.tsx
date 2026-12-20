import React, { useRef, useState, useEffect } from 'react';
import { View, Text, ImageBackground, StyleSheet, Animated, PanResponder, useWindowDimensions, TouchableOpacity } from 'react-native';
import type { ImageStyle } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import VerifiedBadge, {verifiedColor} from './VerifiedBadge';
import { colors, gradients, typography } from '../styles/tokens';

import {getInitials, roleAccent} from '../styles/discoverCard';

export type Profile = {
  id: string;
  name: string;
  role: string;
  industry?: string;
  image: any;           // { uri } | null | number (require)
  matchPercent?: number;
  verified?: boolean;
  likedYou?: boolean;
  fullData?: any;       // full FeedUser object, passed through for navigation
};

const ROTATION = 20;
const HEADER_HEIGHT = 2;

const cardImageStyle: ImageStyle = { width: '100%', height: '100%' };

export default function SwipeDeck({
  data,
  onSwipeLeft,
  onSwipeRight,
  onSuperLike,
  initialIndex = 0,
  controlledIndex,
  onIndexChange,
  renderDetails,
  disabled = false,
  interestsDisabled = false,
  onDeckEmpty,
  onViewDetails,
}: {
  data: Profile[];
  onSwipeLeft?: (p: Profile) => void;
  onSwipeRight?: (p: Profile) => void;
  onSuperLike?: (p: Profile) => void;
  initialIndex?: number;
  controlledIndex?: number;
  onIndexChange?: (index: number, profile?: Profile) => void;
  renderDetails?: (profile: Profile) => React.ReactNode;
  disabled?: boolean;
  interestsDisabled?: boolean;
  onDeckEmpty?: () => void;
  onViewDetails?: (p: Profile) => void;
}) {
  const {width, height} = useWindowDimensions();
  const threshold = width * 0.25;
  const [localIndex, setIndex] = useState(initialIndex);
  const index = controlledIndex ?? localIndex;
  const animating = useRef(false);
  const [lastItem, setLastItem] = useState<Profile | undefined>(undefined);
  const position = useRef(new Animated.ValueXY()).current;

  const panResponder = PanResponder.create({
      onMoveShouldSetPanResponder: (_, {dx, dy}) => !disabled && !animating.current &&
        ((Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) && (!interestsDisabled || dx<0)) ||
         (!interestsDisabled && !!onSuperLike && dy < -12 && -dy > Math.abs(dx))),
      onPanResponderMove: Animated.event(
        [null, { dx: position.x, dy: position.y }],
        { useNativeDriver: false },
      ),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > threshold) forceSwipe('right');
        else if (gesture.dx < -threshold) forceSwipe('left');
        else if (onSuperLike && gesture.dy < -threshold) forceSwipe('up');
        else resetPosition();
      },
      onPanResponderTerminate: () => resetPosition(),
  });

  const forceSwipe = (direction: 'left' | 'right' | 'up') => {
    if (disabled || animating.current || !data[index]) return;
    if(interestsDisabled && direction!=='left'){resetPosition();return;}
    animating.current = true;
    const x = direction === 'right' ? width : direction === 'left' ? -width : 0;
    const y = direction === 'up' ? -height : 0;
    Animated.timing(position, { toValue: { x, y }, duration: 250, useNativeDriver: false })
      .start(({finished}) => {
        animating.current = false;
        if (finished) onSwipeComplete(direction);
      });
  };

  const onSwipeComplete = (direction: 'left' | 'right' | 'up') => {
    const item = data[index];
    setLastItem(item);
    position.setValue({ x: 0, y: 0 });
    if (controlledIndex === undefined) {
      const next = index + 1;
      setIndex(next);
      if (next >= data.length) onDeckEmpty?.();
    }
    if (direction === 'left') onSwipeLeft && onSwipeLeft(item);
    if (direction === 'right') onSwipeRight && onSwipeRight(item);
    if (direction === 'up') onSuperLike && onSuperLike(item);
  };

  const resetPosition = () => {
    Animated.spring(position, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
  };

  useEffect(() => () => position.stopAnimation(), [position]);

  const rotate = position.x.interpolate({
    inputRange: [-width * 1.5, 0, width * 1.5],
    outputRange: [`-${ROTATION}deg`, '0deg', `${ROTATION}deg`],
  });
  const likeOpacity = position.x.interpolate({ inputRange: [0, threshold * 0.35, threshold], outputRange: [0, 0, 1], extrapolate: 'clamp' });
  const passOpacity = position.x.interpolate({ inputRange: [-threshold, -threshold * 0.35, 0], outputRange: [1, 0, 0], extrapolate: 'clamp' });
  const superOpacity = position.y.interpolate({ inputRange: [-threshold, -threshold * 0.35, 0], outputRange: [1, 0, 0], extrapolate: 'clamp' });

  const renderCard = (item: Profile, isTop: boolean) => {
    if (!item) return null;
    const accent = roleAccent(item.role);
    const roleBg = accent + '40';
    const hasPhoto = typeof item.image === 'number' || !!item.image?.uri;
    const initials = getInitials(item.name);
    const roleLabel = item.role ? item.role.charAt(0).toUpperCase() + item.role.slice(1) : 'Member';

    const content = (
      <View style={[styles.cardInner, { borderColor: accent }]}>
        {/* Photo or initials background */}
        {hasPhoto ? (
          <ImageBackground
            source={item.image}
            style={styles.cardImage}
            imageStyle={cardImageStyle}
          >
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.08)', 'rgba(24,18,50,0.95)']}
              start={{ x: 0, y: 0.35 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <CardOverlay item={item} accent={accent} roleBg={roleBg} roleLabel={roleLabel}
              likeOpacity={likeOpacity} passOpacity={passOpacity} superOpacity={onSuperLike ? superOpacity : undefined}
              onViewDetails={onViewDetails} isTop={isTop} />
          </ImageBackground>
        ) : (
          <View style={[styles.cardImage, { backgroundColor: roleBg }]}>
            <View style={styles.initialsWrap}>
              <View style={[styles.initialsCircle, { borderColor: accent }]}>
                <Text style={[styles.initialsText, { color: accent }]}>{initials}</Text>
              </View>
            </View>
            <LinearGradient
              colors={['transparent', 'rgba(24,18,50,0.97)']}
              start={{ x: 0, y: 0.45 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <CardOverlay item={item} accent={accent} roleBg={roleBg} roleLabel={roleLabel}
              likeOpacity={likeOpacity} passOpacity={passOpacity} superOpacity={onSuperLike ? superOpacity : undefined}
              onViewDetails={onViewDetails} isTop={isTop} />
          </View>
        )}

        {/* Details panel below photo */}
        {renderDetails && (
          <View style={styles.detailsContainer}>
            {renderDetails(item)}
          </View>
        )}
      </View>
    );

    if (!isTop) {
      return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[styles.card, styles.backCard]}>{content}</View>;
    }
    return disabled ? (
      <View style={styles.card}>{content}</View>
    ) : (
      <Animated.View
        style={[styles.card, { transform: [...position.getTranslateTransform(), { rotate }] }]}
        {...panResponder.panHandlers}
      >
        {content}
      </Animated.View>
    );
  };

  const activeCurrent: Profile | undefined = data[index] ?? (disabled ? lastItem : undefined);
  const next = data[index + 1];

  useEffect(() => { onIndexChange && onIndexChange(index, data[index]); }, [index]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.stage}>
        {next && renderCard(next, false)}
        {activeCurrent && renderCard(activeCurrent, true)}
      </View>
      {activeCurrent && (
        <View style={styles.actionBar} pointerEvents={disabled ? 'none' : 'auto'}>
          <TouchableOpacity disabled={disabled} accessibilityRole="button" accessibilityLabel="Pass"
            style={[styles.circleBtn, styles.passBtn,disabled&&{opacity:0.45}]} onPress={() => forceSwipe('left')}>
            <Icon name="close" size={28} color="#FFC0CD" />
          </TouchableOpacity>
          {onSuperLike && <TouchableOpacity disabled={disabled||interestsDisabled} accessibilityRole="button" accessibilityLabel="Super Like" accessibilityState={{disabled:disabled||interestsDisabled}}
            style={[styles.circleBtn, styles.superBtn,(disabled||interestsDisabled)&&{opacity:0.45}]} onPress={() => forceSwipe('up')}>
            <Icon name="star" size={22} color="#fff" />
          </TouchableOpacity>}
          <TouchableOpacity disabled={disabled||interestsDisabled} accessibilityRole="button" accessibilityLabel="Like" accessibilityState={{disabled:disabled||interestsDisabled}}
            style={[styles.circleBtn, styles.likeActionBtn,(disabled||interestsDisabled)&&{opacity:0.45}]} onPress={() => forceSwipe('right')}>
            <Icon name="heart" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ── Overlay content rendered on top of the photo/initials ─────────────────────
function CardOverlay({
  item, accent, roleBg, roleLabel,
  likeOpacity, passOpacity, superOpacity,
  onViewDetails, isTop,
}: {
  item: Profile; accent: string; roleBg: string; roleLabel: string;
  likeOpacity: Animated.AnimatedInterpolation<number>;
  passOpacity: Animated.AnimatedInterpolation<number>;
  superOpacity?: Animated.AnimatedInterpolation<number>;
  onViewDetails?: (p: Profile) => void;
  isTop: boolean;
}) {
  return (
    <>
      {/* Decision labels — only on top animated card */}
      {isTop && (
        <>
          <Animated.View style={[styles.decisionLabel, styles.likeLabel, { opacity: likeOpacity }]}>
            <Text style={styles.likeText}>LIKE</Text>
          </Animated.View>
          <Animated.View style={[styles.decisionLabel, styles.passLabel, { opacity: passOpacity }]}>
            <Text style={styles.passText}>PASS</Text>
          </Animated.View>
          {superOpacity && <Animated.View style={[styles.decisionLabel, styles.superLabel, { opacity: superOpacity }]}>
            <Icon name="star" size={16} color="#fff" />
            <Text style={styles.superText}> SUPER</Text>
          </Animated.View>}
        </>
      )}

      {/* Role badge */}
      <View style={[styles.roleBadge, { backgroundColor: roleBg, borderColor: accent }]}>
        <Text style={[styles.roleBadgeText, { color: accent }]}>{roleLabel}</Text>
      </View>

      {/* Verified badge */}
      {item.verified && (
        <View style={styles.verifiedBadge}>
          <VerifiedBadge size={16}/>
          <Text style={[styles.verifiedText,{color:verifiedColor}]}>Verified</Text>
        </View>
      )}

      {/* Bottom name + match */}
      <View style={styles.nameArea}>
        <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
        <View style={styles.bottomRow}>
          {typeof item.matchPercent === 'number' && (
            <View style={[styles.matchPill, { backgroundColor: accent + 'CC' }]}>
              <Text style={styles.matchText}>{Math.round(item.matchPercent)}% Match</Text>
            </View>
          )}
          {onViewDetails && (
            <TouchableOpacity style={[styles.detailsBtn, { borderColor: accent }]} onPress={() => onViewDetails(item)}>
              <Icon name="eye-outline" size={13} color={accent} />
              <Text style={[styles.detailsBtnText, { color: accent }]}> Details</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: HEADER_HEIGHT + 8,
    position: 'relative',
    height: '100%',
  },
  stage: {flex: 1, width: '100%', alignItems: 'center'},
  card: {
    width: '96%',
    height: '96%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 8,
  },
  cardInner: {
    flex: 1,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 2,
  },
  backCard: {
    transform: [{ scale: 0.97 }, { translateY: 12 }],
    opacity: 0.25,
    top: 4,
    position: 'absolute',
  },
  cardImage: {
    width: '100%',
    flex: 1,
    position: 'relative',
  },
  initialsWrap: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  initialsCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  initialsText: {
    fontSize: 36,
    fontFamily: 'Inter-Bold',
  },
  roleBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    zIndex: 5,
  },
  roleBadgeText: {
    fontSize: 12,
    fontFamily: 'Inter-Bold',
  },
  verifiedBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00000050',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    zIndex: 5,
  },
  verifiedText: {
    color: '#8CEAFF',
    fontFamily: typography.fonts.medium,
    fontSize: 11,
    marginLeft: 4,
  },
  nameArea: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    zIndex: 5,
  },
  name: {
    color: colors.textPrimary,
    fontFamily: typography.fonts.display,
    fontSize: 26,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  matchPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  matchText: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  detailsBtnText: {
    fontFamily: typography.fonts.medium,
    fontSize: 12,
  },
  detailsContainer: {
    backgroundColor: '#221B3A',
    position: 'relative',
    width: '100%',
  },
  decisionLabel: {
    position: 'absolute',
    top: 64,
    backgroundColor: 'rgba(22,16,38,0.92)',
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  likeLabel: { right: 16, borderColor: '#57E37A' },
  likeText: { color: '#57E37A', fontFamily: 'Inter-Bold', fontSize: 14 },
  passLabel: { left: 16, borderColor: '#FF5C7A' },
  passText: { color: '#FF5C7A', fontFamily: 'Inter-Bold', fontSize: 14 },
  superLabel: { alignSelf: 'center', top: 16, borderColor: '#FFB020', flexDirection: 'row', alignItems: 'center' },
  superText: { color: '#FFB020', fontFamily: 'Inter-Bold', fontSize: 14 },
  actionBar: {
    paddingTop: 8,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  circleBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  passBtn: {
    backgroundColor: '#302136',
    borderWidth: 1.5,
    borderColor: '#AE647D',
  },
  superBtn: {
    backgroundColor: '#FFB020',
    borderWidth: 3,
    borderColor: '#FFFFFF33',
  },
  likeActionBtn: {
    backgroundColor: '#B44BFF',
    borderWidth: 3,
    borderColor: '#FFFFFF33',
  },
});

