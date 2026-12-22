const { getMembershipFee } = require("../services/addressPricing");

describe("getMembershipFee", () => {
    test.each([
        "Apna Boys Hostel",
        "apna boy's hostel jj campus",
        "Apnea boys hostel",
        "ABH, room no. 47",
        "RM Bhatt Boys Hostel, Mumbai 08",
        "R.M.Bhatt",
        "r m bhat hostel room no a24",
        "Old Boys Hostel, near 14 number gate",
        "OBH Grant Medical College",
        "Nurses boys hostel",
        "Institute of Nursing Education Mumbai",
        "RMO hostel JJH",
        "BMS quarter",
        "J. J. Hospital Compound, Cement Chawl, C Block",
        "J J Hospital",
        "JJCampus",
        "RM Boys Hostel Mumbai",
        "Room no 2 Bairamji Chawl",
        "Room no 4 Baithi Bhairamji chawl",
        "Sir Jamshedji Jeejeebhoy Hospital, Byculla",
        "Apna Boys Hostel, JJ Hospital, Nagpada, Mumbai",
        "Trimurti, JJ Hospital Campus, Nagpada, Mumbai",
    ])("charges 3000 on the JJ campus: %s", (address) => {
        expect(getMembershipFee(address)).toBe(3000);
    });

    test.each([
        "Umarkhadi",
        "Pratham Darshani CHS, Umerkhadi Mumbai 400009",
        "Noor Baug, Nagpada, Mumbai Central",
        "Mavji Rathod Road Dongri",
        "Jamnadas Building, Girgaon Mumbai 400004",
        "Tarwala Terrace, Sandhurst Road",
        "Fidvi Mansion, Chinchbunder",
        "Seva Niketan Byculla Mumbai",
        "320, Sir Jamshedji Jeejeebhoy Rd, New Nagpada, Byculla",
        "Grandeur Bldg, near JJ Hospital, Ramchandra Bhatt Marg, Noorbaug",
        "Near JJ Hospital Campus, Dongri",
    ])("charges 6000 in nearby areas: %s", (address) => {
        expect(getMembershipFee(address)).toBe(6000);
    });

    test.each([
        "Thane",
        "Mumbai, Maharashtra 400008",
        "Room no.12",
        "India",
        "Near JJ Hospital",
        "Near Ahilyadevi Holkar Chowk, Nashik",
        "",
        undefined,
    ])("returns null when the address is not recognised: %s", (address) => {
        expect(getMembershipFee(address)).toBeNull();
    });
});
