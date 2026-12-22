import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom';
import "./Payment.css"

const Payment = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const host = process.env.REACT_APP_HOST_NAME;

    const [payment, setPayment] = useState(null);
    const [error, setError] = useState(null);   // { message, canRetry }
    const [hasPaid, setHasPaid] = useState(false);

    const loadPayment = useCallback(async (signal) => {
        setError(null);
        try {
            const response = await fetch(`${host}/user/payment/${token}`, { signal });
            const json = await response.json();

            if (json.success) {
                setPayment(json.Data);
            }
            else {
                setError({ message: json.Error, canRetry: response.status >= 500 });
            }
        } catch (err) {
            if (signal?.aborted) return;
            console.error("Error loading the payment:", err);
            setError({ message: "Network error, please try again.", canRetry: true });
        }
    }, [host, token]);

    useEffect(() => {
        const controller = new AbortController();
        loadPayment(controller.signal);
        return () => controller.abort();
    }, [loadPayment]);

    // Title change
    useEffect(() => {
        document.title = "Navyug Gym - Payment";
    }, []);

    if (error) {
        return (
            <div className='payment'>
                <p role="alert">{error.message}</p>
                {error.canRetry && <button type="button" className='paymentBtn' onClick={() => loadPayment()}>Try again</button>}
            </div>
        )
    }

    if (!payment) {
        return <div className='payment'><p role="status">Loading your payment...</p></div>
    }

    if (payment.status === "accepted") {
        return (
            <div className='payment'>
                <h2>Payment received</h2>
                <p>{payment.name}, your membership is approved.</p>
            </div>
        )
    }

    return (
        <div className='payment'>
            <h2>Pay your membership fee</h2>
            <p>{payment.name}</p>
            <p className='paymentAmount'>₹{payment.amount.toLocaleString("en-IN")}</p>
            <img className='paymentQr' src={payment.qrCode} alt="UPI QR code for your membership fee" width="260" height="260" />
            <p>Scan this code with any UPI app.</p>
            <a className='paymentBtn paymentUpi' href={payment.upiLink}>Pay with UPI app</a>

            {hasPaid ? (
                <>
                    <p>Send your payment screenshot to the gym on WhatsApp. We will check it and email you.</p>
                    <a className='paymentBtn' href={payment.whatsappLink} target="_blank" rel="noopener noreferrer" onClick={() => navigate("/user/home")}>Send screenshot on WhatsApp</a>
                </>
            ) : (
                <button type="button" className='paymentBtn' onClick={() => setHasPaid(true)}>Are you paid?</button>
            )}
        </div>
    )
}

export default Payment
