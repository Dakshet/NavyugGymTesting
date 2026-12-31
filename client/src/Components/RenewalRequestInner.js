import React, { useState } from 'react'
import "../Pages/AdminPannel.css"
import "./RenewalRequestInner.css"
import AdminPannelModal from './AdminPannelModal';

// A member who asked to renew on the website, shown among the new applications.
// There is no Delete here on purpose: it would remove the member, not the request.
const RenewalRequestInner = ({ data }) => {
    const [openAddPanelUserInfo, setOpenAddPanelUserInfo] = useState(false);

    return (
        <>
            <AdminPannelModal data={data} openAddPanelUserInfo={openAddPanelUserInfo} setOpenAddPanelUserInfo={setOpenAddPanelUserInfo} />
            <div className='adminPannelInner'>
                <div className="adminPannelInnerBox">
                    <p className='renewalTag'>Renewal</p>
                    <h5>Name: {data[0].toUpperCase()}</h5>
                    <h6>Phone no: +91 {data[2]}</h6>
                    <h6>Current address: {data[3]}</h6>
                    <h6>Membership End: {data[6]}</h6>
                    <h6>Payment: {data[16]}</h6>
                    <h6>Asked on: {data[19]}</h6>
                    <button type="button" className='renewalBtn' onClick={() => setOpenAddPanelUserInfo(true)}>Check and renew</button>
                </div>
            </div>
        </>
    )
}

export default RenewalRequestInner
