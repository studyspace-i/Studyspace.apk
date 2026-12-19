/* All States / Union Territories of India with their districts (written from public knowledge — a very new district may be missing,
   that is why every list ends with "Other (type manually)").  Used by the Admit Student page.
   window.IndiaGeo.states -> [names]   window.IndiaGeo.districts(state) -> [names]   window.IndiaGeo.bind({state, district, other}) */
(function () {
  var D = {
    "Andhra Pradesh": "Alluri Sitharama Raju,Anakapalli,Ananthapuramu,Annamayya,Bapatla,Chittoor,Dr. B.R. Ambedkar Konaseema,East Godavari,Eluru,Guntur,Kakinada,Krishna,Kurnool,Nandyal,NTR,Palnadu,Parvathipuram Manyam,Prakasam,Sri Potti Sriramulu Nellore,Sri Sathya Sai,Srikakulam,Tirupati,Visakhapatnam,Vizianagaram,West Godavari,YSR Kadapa",
    "Arunachal Pradesh": "Anjaw,Changlang,Dibang Valley,East Kameng,East Siang,Kamle,Kra Daadi,Kurung Kumey,Lepa Rada,Lohit,Longding,Lower Dibang Valley,Lower Siang,Lower Subansiri,Namsai,Pakke-Kessang,Papum Pare,Shi Yomi,Siang,Tawang,Tirap,Upper Siang,Upper Subansiri,West Kameng,West Siang",
    "Assam": "Baksa,Barpeta,Biswanath,Bongaigaon,Cachar,Charaideo,Chirang,Darrang,Dhemaji,Dhubri,Dibrugarh,Dima Hasao,Goalpara,Golaghat,Hailakandi,Hojai,Jorhat,Kamrup,Kamrup Metropolitan,Karbi Anglong,Karimganj,Kokrajhar,Lakhimpur,Majuli,Morigaon,Nagaon,Nalbari,Sivasagar,Sonitpur,South Salmara-Mankachar,Tinsukia,Udalguri,West Karbi Anglong",
    "Bihar": "Araria,Arwal,Aurangabad,Banka,Begusarai,Bhagalpur,Bhojpur,Buxar,Darbhanga,East Champaran (Motihari),Gaya,Gopalganj,Jamui,Jehanabad,Kaimur (Bhabua),Katihar,Khagaria,Kishanganj,Lakhisarai,Madhepura,Madhubani,Munger,Muzaffarpur,Nalanda,Nawada,Patna,Purnia,Rohtas,Saharsa,Samastipur,Saran,Sheikhpura,Sheohar,Sitamarhi,Siwan,Supaul,Vaishali,West Champaran",
    "Chhattisgarh": "Balod,Baloda Bazar,Balrampur,Bastar,Bemetara,Bijapur,Bilaspur,Dantewada,Dhamtari,Durg,Gariaband,Gaurela-Pendra-Marwahi,Janjgir-Champa,Jashpur,Kabirdham,Kanker,Khairagarh-Chhuikhadan-Gandai,Kondagaon,Korba,Koriya,Mahasamund,Manendragarh-Chirmiri-Bharatpur,Mohla-Manpur-Ambagarh Chowki,Mungeli,Narayanpur,Raigarh,Raipur,Rajnandgaon,Sakti,Sarangarh-Bilaigarh,Sukma,Surajpur,Surguja",
    "Goa": "North Goa,South Goa",
    "Gujarat": "Ahmedabad,Amreli,Anand,Aravalli,Banaskantha,Bharuch,Bhavnagar,Botad,Chhota Udaipur,Dahod,Dang,Devbhoomi Dwarka,Gandhinagar,Gir Somnath,Jamnagar,Junagadh,Kheda,Kutch,Mahisagar,Mehsana,Morbi,Narmada,Navsari,Panchmahal,Patan,Porbandar,Rajkot,Sabarkantha,Surat,Surendranagar,Tapi,Vadodara,Valsad",
    "Haryana": "Ambala,Bhiwani,Charkhi Dadri,Faridabad,Fatehabad,Gurugram,Hisar,Jhajjar,Jind,Kaithal,Karnal,Kurukshetra,Mahendragarh,Nuh,Palwal,Panchkula,Panipat,Rewari,Rohtak,Sirsa,Sonipat,Yamunanagar",
    "Himachal Pradesh": "Bilaspur,Chamba,Hamirpur,Kangra,Kinnaur,Kullu,Lahaul and Spiti,Mandi,Shimla,Sirmaur,Solan,Una",
    "Jharkhand": "Bokaro,Chatra,Deoghar,Dhanbad,Dumka,East Singhbhum,Garhwa,Giridih,Godda,Gumla,Hazaribagh,Jamtara,Khunti,Koderma,Latehar,Lohardaga,Pakur,Palamu,Ramgarh,Ranchi,Sahibganj,Seraikela Kharsawan,Simdega,West Singhbhum",
    "Karnataka": "Bagalkote,Ballari,Belagavi,Bengaluru Rural,Bengaluru Urban,Bidar,Chamarajanagar,Chikkaballapura,Chikkamagaluru,Chitradurga,Dakshina Kannada,Davanagere,Dharwad,Gadag,Hassan,Haveri,Kalaburagi,Kodagu,Kolar,Koppal,Mandya,Mysuru,Raichur,Ramanagara,Shivamogga,Tumakuru,Udupi,Uttara Kannada,Vijayanagara,Vijayapura,Yadgir",
    "Kerala": "Alappuzha,Ernakulam,Idukki,Kannur,Kasaragod,Kollam,Kottayam,Kozhikode,Malappuram,Palakkad,Pathanamthitta,Thiruvananthapuram,Thrissur,Wayanad",
    "Madhya Pradesh": "Agar Malwa,Alirajpur,Anuppur,Ashoknagar,Balaghat,Barwani,Betul,Bhind,Bhopal,Burhanpur,Chhatarpur,Chhindwara,Damoh,Datia,Dewas,Dhar,Dindori,Guna,Gwalior,Harda,Indore,Jabalpur,Jhabua,Katni,Khandwa,Khargone,Maihar,Mandla,Mandsaur,Mauganj,Morena,Narmadapuram (Hoshangabad),Narsinghpur,Neemuch,Niwari,Pandhurna,Panna,Raisen,Rajgarh,Ratlam,Rewa,Sagar,Satna,Sehore,Seoni,Shahdol,Shajapur,Sheopur,Shivpuri,Sidhi,Singrauli,Tikamgarh,Ujjain,Umaria,Vidisha",
    "Maharashtra": "Ahilyanagar (Ahmednagar),Akola,Amravati,Beed,Bhandara,Buldhana,Chandrapur,Chhatrapati Sambhajinagar (Aurangabad),Dharashiv (Osmanabad),Dhule,Gadchiroli,Gondia,Hingoli,Jalgaon,Jalna,Kolhapur,Latur,Mumbai City,Mumbai Suburban,Nagpur,Nanded,Nandurbar,Nashik,Palghar,Parbhani,Pune,Raigad,Ratnagiri,Sangli,Satara,Sindhudurg,Solapur,Thane,Wardha,Washim,Yavatmal",
    "Manipur": "Bishnupur,Chandel,Churachandpur,Imphal East,Imphal West,Jiribam,Kakching,Kamjong,Kangpokpi,Noney,Pherzawl,Senapati,Tamenglong,Tengnoupal,Thoubal,Ukhrul",
    "Meghalaya": "East Garo Hills,East Jaintia Hills,East Khasi Hills,Eastern West Khasi Hills,North Garo Hills,Ri Bhoi,South Garo Hills,South West Garo Hills,South West Khasi Hills,West Garo Hills,West Jaintia Hills,West Khasi Hills",
    "Mizoram": "Aizawl,Champhai,Hnahthial,Khawzawl,Kolasib,Lawngtlai,Lunglei,Mamit,Saitual,Serchhip,Siaha",
    "Nagaland": "Chümoukedima,Dimapur,Kiphire,Kohima,Longleng,Mokokchung,Mon,Niuland,Noklak,Peren,Phek,Shamator,Tseminyü,Tuensang,Wokha,Zunheboto",
    "Odisha": "Angul,Balangir,Balasore,Bargarh,Bhadrak,Boudh,Cuttack,Deogarh,Dhenkanal,Gajapati,Ganjam,Jagatsinghpur,Jajpur,Jharsuguda,Kalahandi,Kandhamal,Kendrapara,Kendujhar (Keonjhar),Khordha,Koraput,Malkangiri,Mayurbhanj,Nabarangpur,Nayagarh,Nuapada,Puri,Rayagada,Sambalpur,Subarnapur,Sundargarh",
    "Punjab": "Amritsar,Barnala,Bathinda,Faridkot,Fatehgarh Sahib,Fazilka,Ferozepur,Gurdaspur,Hoshiarpur,Jalandhar,Kapurthala,Ludhiana,Malerkotla,Mansa,Moga,Pathankot,Patiala,Rupnagar,Sahibzada Ajit Singh Nagar (Mohali),Sangrur,Shahid Bhagat Singh Nagar (Nawanshahr),Sri Muktsar Sahib,Tarn Taran",
    "Rajasthan": "Ajmer,Alwar,Anupgarh,Balotra,Banswara,Baran,Barmer,Beawar,Bharatpur,Bhilwara,Bikaner,Bundi,Chittorgarh,Churu,Dausa,Deeg,Dholpur,Didwana-Kuchaman,Dudu,Dungarpur,Gangapur City,Hanumangarh,Jaipur,Jaipur Rural,Jaisalmer,Jalore,Jhalawar,Jhunjhunu,Jodhpur,Jodhpur Rural,Karauli,Kekri,Khairthal-Tijara,Kota,Kotputli-Behror,Nagaur,Neem Ka Thana,Pali,Phalodi,Pratapgarh,Rajsamand,Salumbar,Sanchore,Sawai Madhopur,Shahpura,Sikar,Sirohi,Sri Ganganagar,Tonk,Udaipur",
    "Sikkim": "Gangtok,Gyalshing (West Sikkim),Mangan (North Sikkim),Namchi (South Sikkim),Pakyong,Soreng",
    "Tamil Nadu": "Ariyalur,Chengalpattu,Chennai,Coimbatore,Cuddalore,Dharmapuri,Dindigul,Erode,Kallakurichi,Kancheepuram,Kanniyakumari,Karur,Krishnagiri,Madurai,Mayiladuthurai,Nagapattinam,Namakkal,Nilgiris,Perambalur,Pudukkottai,Ramanathapuram,Ranipet,Salem,Sivaganga,Tenkasi,Thanjavur,Theni,Thoothukudi,Tiruchirappalli,Tirunelveli,Tirupathur,Tiruppur,Tiruvallur,Tiruvannamalai,Tiruvarur,Vellore,Viluppuram,Virudhunagar",
    "Telangana": "Adilabad,Bhadradri Kothagudem,Hanumakonda,Hyderabad,Jagtial,Jangaon,Jayashankar Bhupalpally,Jogulamba Gadwal,Kamareddy,Karimnagar,Khammam,Komaram Bheem Asifabad,Mahabubabad,Mahabubnagar,Mancherial,Medak,Medchal-Malkajgiri,Mulugu,Nagarkurnool,Nalgonda,Narayanpet,Nirmal,Nizamabad,Peddapalli,Rajanna Sircilla,Rangareddy,Sangareddy,Siddipet,Suryapet,Vikarabad,Wanaparthy,Warangal,Yadadri Bhuvanagiri",
    "Tripura": "Dhalai,Gomati,Khowai,North Tripura,Sepahijala,South Tripura,Unakoti,West Tripura",
    "Uttar Pradesh": "Agra,Aligarh,Ambedkar Nagar,Amethi,Amroha,Auraiya,Ayodhya,Azamgarh,Baghpat,Bahraich,Ballia,Balrampur,Banda,Barabanki,Bareilly,Basti,Bhadohi,Bijnor,Budaun,Bulandshahr,Chandauli,Chitrakoot,Deoria,Etah,Etawah,Farrukhabad,Fatehpur,Firozabad,Gautam Buddha Nagar,Ghaziabad,Ghazipur,Gonda,Gorakhpur,Hamirpur,Hapur,Hardoi,Hathras,Jalaun,Jaunpur,Jhansi,Kannauj,Kanpur Dehat,Kanpur Nagar,Kasganj,Kaushambi,Kushinagar,Lakhimpur Kheri,Lalitpur,Lucknow,Maharajganj,Mahoba,Mainpuri,Mathura,Mau,Meerut,Mirzapur,Moradabad,Muzaffarnagar,Pilibhit,Pratapgarh,Prayagraj,Raebareli,Rampur,Saharanpur,Sambhal,Sant Kabir Nagar,Shahjahanpur,Shamli,Shrawasti,Siddharthnagar,Sitapur,Sonbhadra,Sultanpur,Unnao,Varanasi",
    "Uttarakhand": "Almora,Bageshwar,Chamoli,Champawat,Dehradun,Haridwar,Nainital,Pauri Garhwal,Pithoragarh,Rudraprayag,Tehri Garhwal,Udham Singh Nagar,Uttarkashi",
    "West Bengal": "Alipurduar,Bankura,Birbhum,Cooch Behar,Dakshin Dinajpur,Darjeeling,Hooghly,Howrah,Jalpaiguri,Jhargram,Kalimpong,Kolkata,Malda,Murshidabad,Nadia,North 24 Parganas,Paschim Bardhaman,Paschim Medinipur,Purba Bardhaman,Purba Medinipur,Purulia,South 24 Parganas,Uttar Dinajpur",
    "Andaman and Nicobar Islands": "Nicobar,North and Middle Andaman,South Andaman",
    "Chandigarh": "Chandigarh",
    "Dadra and Nagar Haveli and Daman and Diu": "Dadra and Nagar Haveli,Daman,Diu",
    "Delhi": "Central Delhi,East Delhi,New Delhi,North Delhi,North East Delhi,North West Delhi,Shahdara,South Delhi,South East Delhi,South West Delhi,West Delhi",
    "Jammu and Kashmir": "Anantnag,Bandipora,Baramulla,Budgam,Doda,Ganderbal,Jammu,Kathua,Kishtwar,Kulgam,Kupwara,Poonch,Pulwama,Rajouri,Ramban,Reasi,Samba,Shopian,Srinagar,Udhampur",
    "Ladakh": "Kargil,Leh",
    "Lakshadweep": "Lakshadweep",
    "Puducherry": "Karaikal,Mahe,Puducherry,Yanam"
  };
  var G = {};
  Object.keys(D).forEach(function (k) { G[k] = D[k].split(","); });
  var OTHER = "Other (type manually)";

  function opt(v, t, sel) { var o = document.createElement("option"); o.value = v; o.textContent = t == null ? v : t; if (sel) o.selected = true; return o; }

  window.IndiaGeo = {
    data: G, OTHER: OTHER,
    states: Object.keys(G).sort(function (a, b) { return a.localeCompare(b); }),
    districts: function (st) { return (G[st] || []).slice().sort(function (a, b) { return a.localeCompare(b); }); },
    /** els = {state:<select>, district:<select>, other:<input>}  — fills the lists and keeps them in sync. Returns {district()} = chosen district text. */
    bind: function (els) {
      var S = els.state, Dd = els.district, O = els.other;
      S.innerHTML = ""; S.appendChild(opt("", "Select state / UT"));
      window.IndiaGeo.states.forEach(function (s) { S.appendChild(opt(s)); });
      function fill() {
        var st = S.value; Dd.innerHTML = "";
        Dd.appendChild(opt("", st ? "Select district" : "Select state first"));
        window.IndiaGeo.districts(st).forEach(function (d) { Dd.appendChild(opt(d)); });
        if (st) Dd.appendChild(opt(OTHER, OTHER));
        Dd.disabled = !st; O.classList.add("hidden"); O.value = "";
      }
      S.addEventListener("change", fill);
      Dd.addEventListener("change", function () { var on = Dd.value === OTHER; O.classList.toggle("hidden", !on); if (on) O.focus(); });
      fill();
      return {
        district: function () { return Dd.value === OTHER ? O.value.trim() : Dd.value; },
        set: function (st, di) {
          S.value = G[st] ? st : ""; fill();
          if (di && G[st] && G[st].indexOf(di) > -1) Dd.value = di; else if (di && st) { Dd.value = OTHER; O.classList.remove("hidden"); O.value = di; }
        },
      };
    },
  };
})();
