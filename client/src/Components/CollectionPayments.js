import React, { useState } from 'react'
import "./CollectionPayments.css"
import { useNavigate } from 'react-router-dom'
import { formatRupees } from '../services/collectionMessage'

const FILTERS = [
    { type: null, label: "All", one: "payment", many: "payments" },
    { type: "New", label: "New", one: "new member", many: "new members" },
    { type: "Renewal", label: "Renewals", one: "renewal", many: "renewals" },
];

const filterPayments = (payments, type) => type ? payments.filter((payment) => payment.type === type) : payments;

// The payments behind the totals, with "Approved by mistake" on recent approvals
const CollectionPayments = ({ payments, cancelApproval, onCancelled }) => {

    const navigate = useNavigate();
    const [filter, setFilter] = useState(FILTERS[0]);
    const [confirmId, setConfirmId] = useState(null);    // member whose approval is about to be cancelled
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const visible = filterPayments(payments, filter.type);
    const visibleAmount = visible.reduce((total, { amount }) => total + amount, 0);

    const handleFilter = (chosen) => {
        setFilter(chosen);
        // A question about a payment that is no longer on screen must not stay open
        askFirst(null);
    }

    const askFirst = (memberId) => {
        setError("");
        setConfirmId(memberId);
    }

    const handleCancel = async (memberId) => {
        setSubmitting(true);
        setError("");
        const { error: message, isExpired } = await cancelApproval(memberId);
        if (isExpired) return navigate("/admin");
        setSubmitting(false);
        if (message) return setError(message);
        onCancelled();
    }

    return (
        <details className="collectionPayments">
            <summary>Show all payments ({payments.length})</summary>
            <div className="collectionFilters" role="group" aria-label="Filter payments">
                {FILTERS.map((option) => (
                    <button type="button" key={option.label} aria-pressed={filter === option} disabled={submitting} onClick={() => handleFilter(option)}>
                        {option.label} ({filterPayments(payments, option.type).length})
                    </button>
                ))}
            </div>
            <p className="collectionFilterTotal" role="status">
                {visible.length === 0
                    ? `No ${filter.many} in this period.`
                    : `${visible.length} ${visible.length === 1 ? filter.one : filter.many}, ${formatRupees(visibleAmount)}`}
            </p>
            <ul>
                {visible.map(({ memberId, date, name, type, amount, method, approvedBy, canCancel }) => (
                    <li key={`${memberId}-${date}`}>
                        <p className="collectionPaymentName"><span>{name}</span><span>{formatRupees(amount)}</span></p>
                        <p>{[date, type, method, approvedBy && `approved by ${approvedBy}`].filter(Boolean).join(", ")}</p>

                        {canCancel && confirmId !== memberId && (
                            <button type="button" onClick={() => askFirst(memberId)} aria-label={`Approved by mistake: ${name}`}>Approved by mistake</button>
                        )}
                        {canCancel && confirmId === memberId && (
                            <div className="collectionConfirm" role="group" aria-label={`Cancel the approval of ${name}`}>
                                <p>Are you sure? This payment will no longer count, and the member goes back to Membership Requests. A form older than 7 days is then deleted by the daily cleanup.</p>
                                {error && <p className="collectionError" role="alert">{error}</p>}
                                <button type="button" className="collectionConfirmYes" disabled={submitting} onClick={() => handleCancel(memberId)}>Yes, cancel the approval</button>
                                <button type="button" disabled={submitting} onClick={() => askFirst(null)}>Keep it</button>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
        </details>
    )
}

export default CollectionPayments
