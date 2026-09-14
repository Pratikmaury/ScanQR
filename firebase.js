import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, doc, setDoc, updateDoc, getDocs, query, where, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCCcoY0N1i0SISN9b2-06qHuhMKKKinjCA",
  authDomain: "pkqrgenerator.firebaseapp.com",
  projectId: "pkqrgenerator",
  storageBucket: "pkqrgenerator.firebasestorage.app",
  messagingSenderId: "579413976877",
  appId: "1:579413976877:web:aee7f5a9b8a478cb0055a4",
  measurementId: "G-JBWRYCS0QY"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Authentication Exports
window.registerUserInFirebase = async function(email, password, name = "", phone = "", organization = "") {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    console.log("Registered user in Firebase:", userCredential.user.email);
    
    // Save additional user info to Firestore
    const userId = userCredential.user.uid;
    try {
      await setDoc(doc(db, "users", userId), {
        uid: userId,
        email: email,
        name: name,
        phone: phone,
        organization: organization,
        createdAt: new Date()
      });
      console.log("User details saved to Firestore");
    } catch (fsErr) {
      console.warn("Saving user details to Firestore failed:", fsErr);
    }

    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error("Firebase registration failed:", error);
    return { success: false, error: error.message };
  }
};

window.loginUserInFirebase = async function(email, password) {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    console.log("Logged in user in Firebase:", userCredential.user.email);
    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error("Firebase login failed:", error);
    return { success: false, error: error.message };
  }
};

window.logoutUserInFirebase = async function() {
  try {
    await signOut(auth);
    console.log("Signed out user from Firebase");
    return { success: true };
  } catch (error) {
    console.error("Firebase signout failed:", error);
    return { success: false, error: error.message };
  }
};

window.onAuthStateChangedCallback = function(callback) {
  onAuthStateChanged(auth, (user) => {
    callback(user);
  });
};

// Firestore Exports
window.saveQRToFirebase = async function(data, userId = "guest") {
  try {
    await addDoc(collection(db, "qrs"), {
      qr: data,
      userId: userId,
      createdAt: new Date()
    });
    console.log("Static QR saved to Firebase");
  } catch (error) {
    console.warn("Static QR save failed:", error);
  }
};

window.saveDynamicQRInFirebase = async function(id, name, qrType, targetUrl, config, userId = "guest") {
  try {
    await setDoc(doc(db, "dynamic_qrs", id), {
      id,
      name,
      qrType,
      targetUrl,
      config,
      userId,
      scans: 0,
      createdAt: new Date()
    });
    console.log("Dynamic QR created in Firebase:", id);
    return true;
  } catch (error) {
    console.error("Dynamic QR creation failed:", error);
    return false;
  }
};

window.updateDynamicQRInFirebase = async function(id, newTargetUrl) {
  try {
    const docRef = doc(db, "dynamic_qrs", id);
    await updateDoc(docRef, {
      targetUrl: newTargetUrl
    });
    console.log("Dynamic QR updated in Firebase:", id);
    return true;
  } catch (error) {
    console.error("Dynamic QR update failed:", error);
    return false;
  }
};

window.saveHostedFileInFirebase = async function(id, name, type, size, base64Data, userId = "guest") {
  try {
    await setDoc(doc(db, "hosted_files", id), {
      id,
      name,
      type,
      size,
      data: base64Data,
      userId,
      createdAt: new Date()
    });
    console.log("Hosted file uploaded to Firebase:", id);
    return true;
  } catch (error) {
    console.error("File upload to Firebase failed:", error);
    return false;
  }
};

window.fetchUserQRsFromFirebase = async function(userId = "guest") {
  try {
    const qrsCollection = collection(db, "dynamic_qrs");
    const q = query(qrsCollection, where("userId", "==", userId));
    const querySnapshot = await getDocs(q);
    const list = [];
    querySnapshot.forEach((doc) => {
      list.push(doc.data());
    });
    return list;
  } catch (error) {
    console.warn("Fetch user QRs failed:", error);
    return null;
  }
};

window.fetchAnalyticsDataFromFirebase = async function(qrId) {
  try {
    const analyticsRef = collection(db, "qr_analytics");
    const q = query(analyticsRef, where("qrId", "==", qrId));
    const querySnapshot = await getDocs(q);
    const list = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.timestamp && data.timestamp.seconds) {
        data.timestamp = new Date(data.timestamp.seconds * 1000);
      }
      list.push(data);
    });
    return list;
  } catch (error) {
    console.error("Fetch analytics failed:", error);
    return null;
  }
};

window.savePaymentToFirebase = async function(userId, amount, planName) {
  try {
    // 1. Add payment record to "payments" collection
    await addDoc(collection(db, "payments"), {
      userId: userId,
      amount: amount,
      planName: planName,
      createdAt: new Date()
    });
    console.log("Payment record added to Firestore");

    // 2. Update package name and payment date-time in "users" collection
    try {
      const userDocRef = doc(db, "users", userId);
      await updateDoc(userDocRef, {
        packageName: planName,
        paymentDate: new Date()
      });
      console.log("User package details updated in Firestore");
    } catch (updateErr) {
      console.warn("User update failed, attempting setDoc with merge:", updateErr);
      try {
        await setDoc(doc(db, "users", userId), {
          uid: userId,
          packageName: planName,
          paymentDate: new Date()
        }, { merge: true });
      } catch (setErr) {
        console.warn("User merge set failed:", setErr);
      }
    }

    return true;
  } catch (error) {
    console.warn("Payment save to Firebase failed:", error);
    return false;
  }
};

window.fetchUserPaymentsFromFirebase = async function(userId) {
  try {
    const paymentsCollection = collection(db, "payments");
    const q = query(paymentsCollection, where("userId", "==", userId));
    const querySnapshot = await getDocs(q);
    const list = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.createdAt && data.createdAt.seconds) {
        data.createdAt = new Date(data.createdAt.seconds * 1000);
      }
      list.push(data);
    });
    return list;
  } catch (error) {
    console.warn("Fetch user payments failed:", error);
    return null;
  }
};

window.fetchUserDetailsFromFirebase = async function(userId) {
  try {
    const userDoc = await getDoc(doc(db, "users", userId));
    if (userDoc.exists()) {
      return userDoc.data();
    }
    return null;
  } catch (error) {
    console.warn("Fetch user details failed:", error);
    return null;
  }
};

window.fetchAllUsersFromFirebase = async function() {
  try {
    const querySnapshot = await getDocs(collection(db, "users"));
    const list = [];
    querySnapshot.forEach((doc) => {
      list.push(doc.data());
    });
    return list;
  } catch (error) {
    console.error("Fetch all users failed:", error);
    return [];
  }
};

window.fetchAllPaymentsFromFirebase = async function() {
  try {
    const querySnapshot = await getDocs(collection(db, "payments"));
    const list = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.createdAt && data.createdAt.seconds) {
        data.createdAt = new Date(data.createdAt.seconds * 1000);
      }
      list.push(data);
    });
    return list;
  } catch (error) {
    console.error("Fetch all payments failed:", error);
    return [];
  }
};

window.adminUpdateUserPackages = async function(userId, proMonthly, proYearly, eliteMonthly, eliteYearly) {
  try {
    const userDocRef = doc(db, "users", userId);
    await updateDoc(userDocRef, {
      proMonthly: proMonthly,
      proYearly: proYearly,
      eliteMonthly: eliteMonthly,
      eliteYearly: eliteYearly
    });
    console.log("Admin updated user packages successfully:", userId);
    return true;
  } catch (error) {
    console.error("Admin update user packages failed:", error);
    return false;
  }
};