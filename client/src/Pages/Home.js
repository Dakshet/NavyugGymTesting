import React, { useCallback, useEffect, useContext, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom';
import "./Home.css"
import ConditionsModal from '../Components/ConditionsModal';
import GymContext from '../context/Gym/GymContext';

// Generous, because the photo upload can be slow on mobile data
const SUBMIT_TIMEOUT_MS = 60000;
const NETWORK_ERROR = "Network error, please try again.";

const Home = () => {
    const navigate = useNavigate();
    const host = process.env.REACT_APP_HOST_NAME;

    const { countWebVisit } = useContext(GymContext);

    const [uPhoto, setUPhoto] = useState("");
    const [fName, setFName] = useState("");
    const [email, setEmail] = useState("");
    const [mobileNo, setMobileNo] = useState("");
    const [address, setAddress] = useState("");
    const [dOB, setDOB] = useState("");
    const [age, setAge] = useState("");
    const [bloodGroup, setBloodGroup] = useState("");
    const [workoutTime, setWorkoutTime] = useState("");
    const [customBloodGroup, setCustomBloodGroup] = useState("");
    const [conditionModal, setConditionModal] = useState("");
    const [paymentMode, setPaymentMode] = useState("");
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [loading, setLoading] = useState(false);
    const [formError, setFormError] = useState(null);   // { field, message }

    const imageUploadRef = useRef(null);
    const addressRef = useRef(null);
    const emailRef = useRef(null);

    const handleUploadImage = () => {
        imageUploadRef.current.click();
    }


    const uploadImage = useCallback((event) => {
        const validImageTypes = ["image/jpeg", "image/jpg"];
        const maxFileSize = 5 * 1024 * 1024; // 5 MB in bytes

        try {
            const file = event.target.files[0];

            if (!file) return; // No file selected

            if (!validImageTypes.includes(file.type)) {
                alert("Please upload an image in JPG or JPEG format.");
                return;
            }

            if (file.size > maxFileSize) {
                alert("File size should not exceed 5 MB.");
                return;
            }

            setUPhoto(file); // Accept the image
        } catch (error) {
            console.error("Error uploading image:", error);
        }
    }, []);



    const handleMobileNoChange = useCallback((e) => {

        let value = e.target.value;

        // Remove all spaces
        value = value.replace(/\s+/g, '');

        // Remove the +91 prefix if present
        if (value.startsWith('+91')) {
            value = value.slice(3);
        }

        // Ensure only the last 10 digits are kept (to handle invalid extra digits)
        value = value.slice(-10);

        setMobileNo(value);
    }, []);



    const handleSubmitForm = useCallback(async (e) => {
        e.preventDefault();

        setLoading(true);
        setFormError(null);

        const finalBloodGroup = bloodGroup === "other" ? customBloodGroup : bloodGroup;

        const formData = new FormData();

        formData.append("uPhoto", uPhoto)
        formData.append("fName", fName)
        formData.append("email", email)
        formData.append("mobileNo", mobileNo)
        formData.append("address", address)
        formData.append("dOB", dOB)
        formData.append("age", age)
        formData.append("bloodGroup", finalBloodGroup)
        formData.append("workoutTime", workoutTime)
        formData.append("paymentMode", paymentMode)

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);

        try {
            const response = await fetch(`${host}/user/signup`, {
                method: "POST",
                body: (formData),
                signal: controller.signal
            })

            const json = await response.json();

            if (json.success) {
                const { paymentMode: savedMode, paymentToken } = json.Data;
                navigate(savedMode === "Online" ? `/payment/${paymentToken}` : "/user/home");
                return;
            }

            if (json.Field === "address") {
                setAddress("");
            }
            setFormError({ field: json.Field, message: json.Error });

        } catch (error) {
            // Covers a lost connection, the timeout above and an unreadable response
            console.error("Error submitting the form:", error);
            setFormError({ message: NETWORK_ERROR });
        } finally {
            clearTimeout(timeoutId);
        }

        setLoading(false);

    }, [uPhoto, fName, email, mobileNo, address, dOB, age, bloodGroup, workoutTime, customBloodGroup, paymentMode, navigate, host]);


    // The form is hidden while loading, so focus the wrong field once it is back on screen
    useEffect(() => {
        if (loading || !formError) return;
        if (formError.field === "address") addressRef.current.focus();
        if (formError.field === "email") emailRef.current.focus();
    }, [loading, formError]);


    // Counter Call
    useEffect(() => {
        countWebVisit()
        // eslint-disable-next-line
    }, [])


    // Title change
    useEffect(() => {
        document.title = "Navyug Gym - Login Form";  // Set the document title to the news title
    }, []);

    return (
        <>
            {loading ? (
                <div className="dumbbell-container" >
                    <div className="dumbbell">
                        <div className="weightScrew" id='leftSide'>
                            <div className="wavex"></div>
                        </div>
                        <div className="weight">
                            <div className="wavex"></div>
                        </div>
                        <div className="handle">
                            <div className="wavexy">
                                <p>Navyug Gym</p>
                            </div>
                        </div>
                        <div className="weight">
                            <div className="wavex"></div>
                        </div>
                        <div className="weightScrew" id='rightSide'>
                            <div className="wavex"></div>
                        </div>
                    </div>
                </div >) : (
                <>

                    <div className='hero'>
                        <div className="heroForm">
                            <form action="" onSubmit={handleSubmitForm}>
                                <div className="uploadImage" onClick={handleUploadImage}>
                                    {uPhoto ? <img src={URL.createObjectURL(uPhoto)} alt="" /> : (
                                        <p>Upload your image</p>
                                    )}
                                    <input type="file" name='uPhoto' ref={imageUploadRef} accept="image/jpeg" id='uPhoto' onChange={uploadImage} required={!uPhoto} />
                                </div>
                                <label htmlFor="fName">Full Name</label>
                                <input type="text" name='fName' id='fName' value={fName} onChange={(e) => setFName(e.target.value)} required />
                                <label htmlFor="email">Email</label>
                                {formError?.field === "email" && <p className='formError' role="alert">{formError.message}</p>}
                                <input type="email" name='email' id='email' ref={emailRef} value={email} onChange={(e) => setEmail(e.target.value)} placeholder='Enter your correct Email Id' required />
                                <label htmlFor="mobileNo">Mobile Number</label>
                                <input type="tel" name='mobileNo' id='mobileNo' value={mobileNo} onChange={handleMobileNoChange} placeholder="No spaces or +91" required minLength={10} />
                                <label htmlFor="address">Address</label>
                                {formError?.field === "address" && <p className='formError' role="alert">{formError.message}</p>}
                                <textarea name="address" id="address" rows="4" ref={addressRef} value={address} onChange={(e) => setAddress(e.target.value)} required ></textarea>
                                <div className='adjustWidth'>
                                    <div>
                                        <label htmlFor="dOB">Date Of Birth</label>
                                        <input type="date" name='dOB' id='dOB' value={dOB} onChange={(e) => setDOB(e.target.value)} required />
                                    </div>
                                    <div>
                                        <label htmlFor="age">AGE</label>
                                        <input type="text" name='age' id='age' value={age} onChange={(e) => setAge(e.target.value)} required />
                                    </div>
                                </div>
                                <div className='adjustWidth'>
                                    <div>
                                        <label htmlFor="bloodGroup">Blood Group</label>
                                        <select name="bloodGroup" id="bloodGroup" value={bloodGroup} required onChange={(e) => setBloodGroup(e.target.value)}>
                                            <option value="">Blood Group</option>
                                            <option value="A+">A+</option>
                                            <option value="A-">A-</option>
                                            <option value="B+">B+</option>
                                            <option value="B-">B-</option>
                                            <option value="AB+">AB+</option>
                                            <option value="AB-">AB-</option>
                                            <option value="O+">O+</option>
                                            <option value="O-">O-</option>
                                            <option value="other">Other</option>
                                        </select>
                                        {bloodGroup === "other" ? <input type="text" value={customBloodGroup} placeholder='Enter your blood group' onChange={(e) => setCustomBloodGroup(e.target.value)} required /> : ""}
                                    </div>
                                    <div>
                                        <label htmlFor="workoutTime">Workout Time</label>
                                        <select name="workoutTime" id="workoutTime" value={workoutTime} required onChange={(e) => setWorkoutTime(e.target.value)}>
                                            <option value="">Select Time</option>
                                            <option value="Morning">Morning</option>
                                            <option value="Evening">Evening</option>
                                        </select>
                                    </div>
                                </div>
                                <fieldset className='paymentModeBox'>
                                    <legend>Payment</legend>
                                    <label>
                                        <input type="radio" name="paymentMode" value="Online" checked={paymentMode === "Online"} onChange={(e) => setPaymentMode(e.target.value)} required />
                                        Pay online (UPI)
                                    </label>
                                    <label>
                                        <input type="radio" name="paymentMode" value="Offline" checked={paymentMode === "Offline"} onChange={(e) => setPaymentMode(e.target.value)} />
                                        Pay offline (cash at the gym)
                                    </label>
                                </fieldset>
                                <div className='checkBoxDiv'>
                                    <input type="checkbox" id="readData" name="readData" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} required />
                                    <label>I have read and agree to the terms of the <span onClick={() => setConditionModal(true)}>Navyug Gym.</span></label>
                                </div>
                                {formError && !["address", "email"].includes(formError.field) && <p className='formError' role="alert">{formError.message}</p>}
                                <button className='formBtn' type="submit" >Submit</button>
                            </form>
                        </div>
                    </div>
                    <ConditionsModal conditionModal={conditionModal} setConditionModal={setConditionModal} />
                </>)
            }
        </>
    )
}

export default Home
