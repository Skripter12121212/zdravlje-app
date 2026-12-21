import { useCallback, useEffect, useRef, type RefObject } from 'react';
import {
  Dimensions,
  findNodeHandle,
  Keyboard,
  UIManager,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type TextInputFocusEvent,
} from 'react-native';

const EXTRA_PADDING = 16;

/**
 * Drži fokusirano tekstualno polje iznad tipkovnice unutar zadanog ScrollViewa.
 *
 * Android edge-to-edge prozor se ne smanjuje sam od sebe kad se otvori tipkovnica, a mjerenje
 * pozicije polja odmah na fokus (prije nego se KeyboardAvoidingView/tipkovnica stigne animirati)
 * daje zastarjelu, premalu vrijednost. Zato se stvarno pomicanje radi tek kad tipkovnica stvarno
 * izađe (keyboardDidShow, nakon animacije) koristeći apsolutnu poziciju na ekranu (UIManager.measure)
 * i stvarnu visinu tipkovnice — ako je tipkovnica već otvorena (prelazak na drugo polje), radi se
 * odmah bez čekanja.
 *
 * Koristi se tako da se na ScrollView zalijepi vraćeni `onScroll` i `scrollRef`, a na svaki
 * TextInput unutar njega vraćeni `onFocus`. Trenutna visina tipkovnice prati se preko
 * keyboardDidShow/keyboardDidHide, umjesto Keyboard.metrics(), jer se metrics() na Androidu
 * pokazao nepouzdanim (vraćao je nulu i kad je tipkovnica otvorena, pa se pomicanje gasilo).
 */
export function useKeyboardAwareScroll(scrollRef: RefObject<ScrollViewInstance | null>) {
  const scrollOffsetRef = useRef(0);
  const currentKeyboardHeightRef = useRef(0);
  const pendingInputHandleRef = useRef<number | null>(null);

  const adjustForInput = useCallback(
    (inputNodeHandle: number, keyboardHeight: number) => {
      if (keyboardHeight <= 0) return;
      UIManager.measure(inputNodeHandle, (_x, _y, _width, height, _pageX, pageY) => {
        const screenHeight = Dimensions.get('window').height;
        const keyboardTop = screenHeight - keyboardHeight;
        const overlap = pageY + height - keyboardTop + EXTRA_PADDING;
        if (overlap > 0) {
          scrollRef.current?.scrollTo({ y: scrollOffsetRef.current + overlap, animated: true });
        }
      });
    },
    [scrollRef]
  );

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      const keyboardHeight = e.endCoordinates?.height ?? 0;
      currentKeyboardHeightRef.current = keyboardHeight;
      const inputHandle = pendingInputHandleRef.current;
      pendingInputHandleRef.current = null;
      if (inputHandle == null) return;
      adjustForInput(inputHandle, keyboardHeight);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      currentKeyboardHeightRef.current = 0;
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [adjustForInput]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
  }, []);

  const onFocus = useCallback(
    (event: TextInputFocusEvent) => {
      const inputNodeHandle = findNodeHandle(event.target);
      if (inputNodeHandle == null) return;
      if (currentKeyboardHeightRef.current > 0) {
        // Tipkovnica je već otvorena (prelazak na drugo polje) — nema novog keyboardDidShow pa se
        // pomak radi odmah sa zadnjom poznatom visinom tipkovnice.
        adjustForInput(inputNodeHandle, currentKeyboardHeightRef.current);
      } else {
        // Tipkovnica se tek otvara — pričekaj keyboardDidShow da dobijemo stvarnu visinu.
        pendingInputHandleRef.current = inputNodeHandle;
      }
    },
    [adjustForInput]
  );

  return { onFocus, onScroll };
}
