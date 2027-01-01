import React, { useCallback, useContext, useEffect, useState } from 'react'
import "./CollectionReport.css"
import { useNavigate } from 'react-router-dom'
import GymContext from '../context/Gym/GymContext'
import CollectionPayments from '../Components/CollectionPayments'
import { MONTH_NAMES, PERIOD, getIstToday, getPeriodRange, listYears } from '../services/collectionPeriod'
import { buildCollectionMessage, formatMonth, formatRupees, hasManyYears } from '../services/collectionMessage'

const PERIOD_OPTIONS = [
    { value: PERIOD.LAST_MONTH, label: "Last month" },
    { value: PERIOD.MONTH, label: "Month" },
    { value: PERIOD.YEAR, label: "Year" },
    { value: PERIOD.DATES, label: "From - To" },
];
const COPIED_MESSAGE_MS = 2500;

const CollectionReport = () => {

    const navigate = useNavigate();
    const { fetchCollectionReport, cancelApproval } = useContext(GymContext);

    const [choice, setChoice] = useState(() => ({ period: PERIOD.MONTH, ...getIstToday(), from: "", to: "" }));
    const [report, setReport] = useState(null);          // { data, title } of the period on screen
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [reloadCount, setReloadCount] = useState(0);
    const [copyState, setCopyState] = useState("");      // "" | "copied" | "failed"

    const range = getPeriodRange(choice);
    const { from, to, title } = range ?? {};
    const isWrongOrder = choice.period === PERIOD.DATES && choice.from && choice.to && !range;

    useEffect(() => {
        if (!localStorage.getItem("gymdata")) navigate("/admin");
    }, [navigate]);

    useEffect(() => {
        document.title = "Navyug Gym - Collection Report";
    }, []);

    useEffect(() => {
        setReport(null);
        setError("");
        setCopyState("");
        if (!from || !localStorage.getItem("gymdata")) return setLoading(false);

        // A slow answer for an earlier choice must not replace the newer one
        let isCurrent = true;
        const load = async () => {
            setLoading(true);
            const { data, error: message, isExpired } = await fetchCollectionReport(from, to);
            if (!isCurrent) return;
            if (isExpired) return navigate("/admin");
            setLoading(false);
            if (message) return setError(message);
            setReport({ data, title });
        }
        load();

        return () => { isCurrent = false; }
    }, [fetchCollectionReport, from, to, title, navigate, reloadCount]);

    useEffect(() => {
        if (copyState !== "copied") return;
        const timer = setTimeout(() => setCopyState(""), COPIED_MESSAGE_MS);
        return () => clearTimeout(timer);
    }, [copyState]);

    const change = (changes) => setChoice((prev) => ({ ...prev, ...changes }));
    const reload = useCallback(() => setReloadCount((prev) => prev + 1), []);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(buildCollectionMessage(report.data, report.title));
            setCopyState("copied");
        } catch (err) {
            console.error("Error copying the report:", err);
            setCopyState("failed");
        }
    }

    const renderPicker = () => {
        if (choice.period === PERIOD.DATES) {
            return (
                <>
                    <label>From<input type="date" value={choice.from} max={choice.to || undefined} onChange={(e) => change({ from: e.target.value })} /></label>
                    <label>To<input type="date" value={choice.to} min={choice.from || undefined} onChange={(e) => change({ to: e.target.value })} /></label>
                </>
            )
        }
        if (choice.period === PERIOD.LAST_MONTH) return null;
        return (
            <>
                {choice.period === PERIOD.MONTH && (
                    <label>Month
                        <select value={choice.month} onChange={(e) => change({ month: Number(e.target.value) })}>
                            {MONTH_NAMES.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
                        </select>
                    </label>
                )}
                <label>Year
                    <select value={choice.year} onChange={(e) => change({ year: Number(e.target.value) })}>
                        {listYears(getIstToday().year).map((year) => <option key={year} value={year}>{year}</option>)}
                    </select>
                </label>
            </>
        )
    }

    const renderReport = ({ data, title: reportTitle }) => {
        const withYear = hasManyYears(data.months);
        return (
            <>
                <h2>Collection for {reportTitle}</h2>

                <dl className="collectionTotals">
                    <div className="collectionTotalMain">
                        <dt>Total collected</dt>
                        <dd>{formatRupees(data.total.amount)}</dd>
                    </div>
                    <div><dt>Total entries</dt><dd>{data.total.entries}</dd></div>
                    <div><dt>New members</dt><dd>{data.newMembers.entries}<span>{formatRupees(data.newMembers.amount)}</span></dd></div>
                    <div><dt>Renewals</dt><dd>{data.renewals.entries}<span>{formatRupees(data.renewals.amount)}</span></dd></div>
                </dl>

                {data.total.entries === 0 && (
                    <p>No payments in this period.{data.recordsFrom && ` The records start on ${data.recordsFrom}.`}</p>
                )}
                {data.unreadable > 0 && (
                    <p className="collectionError" role="alert">{data.unreadable} {data.unreadable === 1 ? "line" : "lines"} in the Payments sheet could not be read, so this total may be too low. Please check the date and amount there.</p>
                )}

                <button type="button" className="collectionCopy" onClick={handleCopy}>{copyState === "copied" ? "Copied" : "Copy report"}</button>
                <p className="collectionStatus" role="status">{copyState === "copied" && "Now paste it in WhatsApp."}</p>
                {copyState === "failed" && (
                    <label className="collectionManualCopy">The report could not be copied. Select this text and copy it.
                        <textarea readOnly rows="10" value={buildCollectionMessage(data, reportTitle)} onFocus={(e) => e.target.select()} />
                    </label>
                )}

                {data.charges.length > 0 && (
                    <table>
                        <caption>Breakdown of charges</caption>
                        <thead><tr><th scope="col">Fee</th><th scope="col">Entries</th><th scope="col">Amount</th></tr></thead>
                        <tbody>
                            {data.charges.map(({ fee, entries, amount }) => (
                                <tr key={fee}><th scope="row">{formatRupees(fee)}</th><td>{entries}</td><td>{formatRupees(amount)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                )}

                {data.months.length > 1 && (
                    <table>
                        <caption>Month-wise collection</caption>
                        <thead><tr><th scope="col">Month</th><th scope="col">Entries</th><th scope="col">Renewals</th><th scope="col">Amount</th></tr></thead>
                        <tbody>
                            {data.months.map(({ month, entries, renewals, amount }) => (
                                <tr key={month}><th scope="row">{formatMonth(month, withYear)}</th><td>{entries}</td><td>{renewals}</td><td>{formatRupees(amount)}</td></tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr><th scope="row">Total</th><td>{data.total.entries}</td><td>{data.renewals.entries}</td><td>{formatRupees(data.total.amount)}</td></tr>
                        </tfoot>
                    </table>
                )}

                {data.payments.length > 0 && <CollectionPayments payments={data.payments} cancelApproval={cancelApproval} onCancelled={reload} />}
            </>
        )
    }

    return (
        <main className="collectionReport">
            <h1>Collection Report</h1>
            <hr />

            <div className="collectionPeriods" role="group" aria-label="Period">
                {PERIOD_OPTIONS.map(({ value, label }) => (
                    <button type="button" key={value} aria-pressed={choice.period === value} onClick={() => change({ period: value })}>{label}</button>
                ))}
            </div>
            <div className="collectionPicker">{renderPicker()}</div>

            {isWrongOrder && <p className="collectionError" role="alert">The From date must be before the To date.</p>}
            {choice.period === PERIOD.DATES && !range && !isWrongOrder && <p>Choose both dates to see the report.</p>}
            {loading && <p role="status">Loading the report...</p>}
            {error && (
                <>
                    <p className="collectionError" role="alert">{error}</p>
                    <button type="button" className="collectionCopy" onClick={reload}>Try again</button>
                </>
            )}
            {report && renderReport(report)}
        </main>
    )
}

export default CollectionReport
