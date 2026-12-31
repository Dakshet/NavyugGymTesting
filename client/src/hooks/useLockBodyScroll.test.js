import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GymContext from '../context/Gym/GymContext';
import AdminPannelModal from '../Components/AdminPannelModal';
import DeadlinePannelModal from '../Components/DeadlinePannelModal';
import SearchBarModal from '../Components/SearchBarModal';
import SubscriptionEndModal from '../Components/SubscriptionEndModal';
import ConditionsModal from '../Components/ConditionsModal';

// The popups of an approved member load the renewal details; these tests never let them arrive
const context = { imageBase64: '', fetchUserImage: () => { }, fetchRenewal: () => new Promise(() => { }), applyRenewal: () => { } };

const member = ['rahul', 'rahul@example.com', '9000000001', 'Byculla Mumbai', 'file-a', '05-11-2026', '05-11-2027', '2000-01-01', '26', 'O+', 'Morning', 'Yes', '6000', 'Admin', 'No', 'No', 'Online'];

const setViewport = (innerWidth, clientWidth) => {
    window.innerWidth = innerWidth;
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: clientWidth });
};

const originalInnerWidth = window.innerWidth;

beforeEach(() => setViewport(1024, 1009));

afterEach(() => {
    window.innerWidth = originalInnerWidth;
    delete document.documentElement.clientWidth;
});

describe.each([
    ['AdminPannelModal', AdminPannelModal, 'openAddPanelUserInfo'],
    ['DeadlinePannelModal', DeadlinePannelModal, 'openDeadlinePannelInfo'],
    ['SearchBarModal', SearchBarModal, 'openSearchBarModal'],
    ['SubscriptionEndModal', SubscriptionEndModal, 'openSubscriptionEndPannelInfo'],
    ['ConditionsModal', ConditionsModal, 'conditionModal'],
])('%s', (name, Modal, openProp) => {
    const modal = (isOpen) => (
        <MemoryRouter>
            <GymContext.Provider value={context}>
                <Modal data={member} dateDiff={3} {...{ [openProp]: isOpen }} />
            </GymContext.Provider>
        </MemoryRouter>
    );

    test('locks the page only while it is open', () => {
        const { rerender } = render(modal(false));
        expect(document.body.style.overflow).toBe('');

        rerender(modal(true));
        expect(document.body.style.overflow).toBe('hidden');
        expect(document.body.style.paddingRight).toBe('15px');

        rerender(modal(false));
        expect(document.body.style.overflow).toBe('');
        expect(document.body.style.paddingRight).toBe('');
    });

    test('unlocks the page when the user leaves with it open', () => {
        const { unmount } = render(modal(true));
        expect(document.body.style.overflow).toBe('hidden');

        unmount();
        expect(document.body.style.overflow).toBe('');
        expect(document.body.style.paddingRight).toBe('');
    });
});

test('adds no padding when the scrollbar takes no space, as on phones', () => {
    setViewport(390, 390);

    render(<ConditionsModal conditionModal />);

    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.paddingRight).toBe('');
});
