import React, { useEffect, useRef } from 'react'
import "./RenewalModal.css"
import useLockBodyScroll from '../hooks/useLockBodyScroll';
import RenewalDetails from './RenewalDetails';

const describeTimeLeft = ({ daysLeft, endDate }) => {
    if (daysLeft < 0) return <>Your membership ended on <strong>{endDate}</strong>.</>;
    if (daysLeft === 0) return <>Your membership <strong>ends today</strong>.</>;
    return <>Your membership has <strong>{daysLeft} {daysLeft === 1 ? "day" : "days"} left</strong>.</>;
}

// Shown to a member who fills the signup form again. `renewal` comes from the server.
const RenewalModal = ({ renewal, submitting, error, onChoose, onClose }) => {
    useLockBodyScroll(true);

    const boxRef = useRef(null);
    const firstName = renewal.name.split(" ")[0];

    useEffect(() => {
        boxRef.current.focus();
    }, []);

    useEffect(() => {
        const closeOnEscape = (e) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", closeOnEscape);
        return () => document.removeEventListener("keydown", closeOnEscape);
    }, [onClose]);

    return (
        <div className='renewalModal'>
            <div className='renewalModalInner' role="dialog" aria-modal="true" aria-labelledby="renewalTitle" ref={boxRef} tabIndex={-1}>
                {renewal.canRenew ? (
                    <>
                        <h2 id="renewalTitle">Welcome back, {firstName}</h2>
                        <p>{describeTimeLeft(renewal)}</p>
                        {renewal.isRequested && <p>You asked to renew on {renewal.requestedOn}. We are waiting for your payment.</p>}
                        <RenewalDetails renewal={renewal} />
                        {error && <p className='renewalError' role="alert">{error}</p>}
                        <button type="button" className='renewalBtn' disabled={submitting} onClick={() => onChoose("Online")}>Pay online with UPI</button>
                        <button type="button" className='renewalBtn renewalBtnOutline' disabled={submitting} onClick={() => onChoose("Offline")}>Pay cash at the gym</button>
                        <button type="button" className='renewalBtn renewalBtnText' disabled={submitting} onClick={onClose}>Close</button>
                    </>
                ) : (
                    <>
                        <h2 id="renewalTitle">You are already a member</h2>
                        <p>Hi {firstName}, your membership is active till <strong>{renewal.endDate}</strong>.</p>
                        <p>You can renew from <strong>{renewal.opensOn}</strong> (after {renewal.daysUntilOpen} {renewal.daysUntilOpen === 1 ? "day" : "days"}).</p>
                        <button type="button" className='renewalBtn renewalBtnOutline' onClick={onClose}>OK</button>
                    </>
                )}
            </div>
        </div>
    )
}

export default RenewalModal
