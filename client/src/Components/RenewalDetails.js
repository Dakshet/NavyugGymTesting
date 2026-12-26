import React from 'react'
import "./RenewalDetails.css"

// The three facts that a member and an admin both check before a renewal
const RenewalDetails = ({ renewal }) => (
    <dl className='renewalDetails'>
        <div>
            <dt>New start</dt>
            <dd>{renewal.newStart}</dd>
        </div>
        <div>
            <dt>New end</dt>
            <dd>{renewal.newEnd}</dd>
        </div>
        <div>
            <dt>Fee</dt>
            <dd>₹{renewal.amount.toLocaleString("en-IN")}</dd>
        </div>
    </dl>
)

export default RenewalDetails
