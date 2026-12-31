import { useLayoutEffect } from 'react';

// Stops the page behind a popup from scrolling while the popup is open.
const useLockBodyScroll = (isLocked) => {
    useLayoutEffect(() => {
        if (!isLocked) return undefined;

        const { style } = document.body;
        const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

        style.overflow = 'hidden';
        // Fill the space the scrollbar leaves, so the page does not jump sideways
        if (scrollbarWidth > 0) {
            style.paddingRight = `${scrollbarWidth}px`;
        }

        return () => {
            style.removeProperty('overflow');
            style.removeProperty('padding-right');
        };
    }, [isLocked]);
};

export default useLockBodyScroll;
