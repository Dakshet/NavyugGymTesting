import React, { useContext, useEffect, useRef, useState } from 'react'
import "./RenewalPanel.css"
import { useNavigate } from 'react-router-dom';
import GymContext from '../context/Gym/GymContext';
import RenewalDetails from './RenewalDetails';

const PAYMENT_METHOD = { UPI: "UPI", CASH: "Cash" };

// The renew section inside the admin's member popups. Mounted only while the popup is open.
const RenewalPanel = ({ memberId, onClose }) => {
    const navigate = useNavigate();
    const { fetchRenewal, renewMember, cancelRenewalRequest, applyRenewal } = useContext(GymContext);

    const [renewal, setRenewal] = useState(null);
    const [method, setMethod] = useState(null);         // chosen payment method, waiting for the confirmation
    const [showQr, setShowQr] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [doneMessage, setDoneMessage] = useState("");

    const panelRef = useRef(null);
    const finishedRef = useRef(null);                   // { member } once something has been saved

    useEffect(() => {
        let isCurrent = true;

        const load = async () => {
            const { data, error: message, isExpired } = await fetchRenewal(memberId);
            if (!isCurrent) return;
            if (isExpired) return navigate("/admin");
            if (message) return setError(message);

            setRenewal(data);
            // The member has already chosen on the website, so go straight to the confirmation
            if (data.isRequested) {
                setMethod(data.paymentMode === "Online" ? PAYMENT_METHOD.UPI : PAYMENT_METHOD.CASH);
            }
        }
        load();

        return () => { isCurrent = false; }
    }, [fetchRenewal, memberId, navigate]);

    // The section sits at the end of a long popup
    useEffect(() => {
        if (renewal?.isRequested) panelRef.current.scrollIntoView?.({ block: "nearest" });
    }, [renewal]);

    // The lists change only when the popup closes: this card may leave its list, and the message with it
    useEffect(() => () => {
        if (finishedRef.current) applyRenewal(memberId, finishedRef.current.member);
    }, [applyRenewal, memberId]);


    const save = async (request, finish) => {
        setSubmitting(true);
        setError("");
        const { data, error: message, isExpired } = await request();
        if (isExpired) return navigate("/admin");
        setSubmitting(false);
        if (message) return setError(message);
        finish(data);
    }

    const handleRenew = () => save(
        () => renewMember(memberId, method, renewal.endDate),
        ({ member, newEnd, isReceiptSent, isPaymentSaved }) => {
            finishedRef.current = { member };
            setDoneMessage(`Membership renewed till ${newEnd}. ${isReceiptSent ? "Receipt sent by email." : "The receipt email could not be sent. Please send the receipt manually."}${isPaymentSaved === false ? " The payment is not in the collection report yet. The daily job will add it." : ""}`);
        }
    );

    const handleNotPaid = () => save(
        () => cancelRenewalRequest(memberId),
        () => {
            finishedRef.current = { member: null };
            setDoneMessage("Renewal request removed. The member is not deleted.");
        }
    );

    const chooseMethod = (chosen) => {
        setMethod(chosen);
        setShowQr(chosen === PAYMENT_METHOD.UPI);
    }


    const renderContent = () => {
        if (doneMessage) {
            return (
                <>
                    <p role="status">{doneMessage}</p>
                    <button type="button" className='renewalBtn renewalBtnOutline' onClick={onClose}>OK</button>
                </>
            )
        }

        if (!renewal) {
            return !error && <p role="status">Loading...</p>
        }

        if (!renewal.canRenew) {
            return <p>Can't renew yet. You can renew from <strong>{renewal.opensOn}</strong> (after {renewal.daysUntilOpen} {renewal.daysUntilOpen === 1 ? "day" : "days"}).</p>
        }

        return (
            <>
                {renewal.isRequested && <p>Asked to renew on <strong>{renewal.requestedOn}</strong>. Payment: <strong>{renewal.paymentMode}</strong>.</p>}
                <RenewalDetails renewal={renewal} />
                {method ? (
                    <>
                        {showQr && <img className='renewalQr' src={renewal.qrCode} alt="UPI QR code for the renewal fee" />}
                        <button type="button" className='renewalBtn' disabled={submitting} onClick={handleRenew}>{method === PAYMENT_METHOD.UPI ? "UPI payment received, renew" : "Cash received, renew"}</button>
                        <button type="button" className='renewalBtn renewalBtnOutline' disabled={submitting} onClick={() => setMethod(null)}>Change payment method</button>
                    </>
                ) : (
                    <>
                        <button type="button" className='renewalBtn' disabled={submitting} onClick={() => chooseMethod(PAYMENT_METHOD.UPI)}>Pay using UPI</button>
                        <button type="button" className='renewalBtn renewalBtnOutline' disabled={submitting} onClick={() => chooseMethod(PAYMENT_METHOD.CASH)}>Pay offline (cash)</button>
                    </>
                )}
                {renewal.isRequested && <button type="button" className='renewalBtn renewalBtnText' disabled={submitting} onClick={handleNotPaid}>Not paid, remove request</button>}
            </>
        )
    }

    return (
        <section className='renewalPanel' aria-label="Renew membership" ref={panelRef}>
            <h3>Renew membership</h3>
            {renderContent()}
            {error && <p className='renewalError' role="alert">{error}</p>}
        </section>
    )
}

export default RenewalPanel
