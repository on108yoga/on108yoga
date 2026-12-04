
console.log("auth.js 실행");

import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
    doc,
    setDoc,
    getDoc,
    
    collection,
    getDocs,
    updateDoc,
    deleteDoc,
    onSnapshot,
    addDoc,
    query,
    where,
    orderBy,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";


// ==========================================
// ✨ 커스텀 토스트 알림 함수 (alert 대체)
// ==========================================
function showToast(message) {
    if (!document.getElementById("toast-style")) {
        const style = document.createElement("style");
        style.id = "toast-style";
        style.innerHTML = `
            .custom-toast {
                position: fixed;
                bottom: 40px;
                left: 50%;
                transform: translateX(-50%) translateY(20px);
                background-color: #3f4e43;
                color: #ffffff;
                padding: 14px 24px;
                border-radius: 30px;
                font-size: 14px;
                font-weight: 500;
                box-shadow: 0 8px 20px rgba(0,0,0,0.18);
                z-index: 9999;
                opacity: 0;
                transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
                pointer-events: none;
                text-align: center;
                min-width: 220px;
                white-space: nowrap;
            }
            .custom-toast.show {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
        `;
        document.head.appendChild(style);
    }

    const existingToast = document.querySelector(".custom-toast");
    if (existingToast) {
        existingToast.remove();
    }

    const toast = document.createElement("div");
    toast.className = "custom-toast";
    toast.innerText = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.add("show");
    }, 10);

    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 2000);
}


// =================
// 회원가입
// =================
const signupForm = document.getElementById("signupForm");

if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const name = document.getElementById("name").value;
        const phone = document.getElementById("phone").value.replace(/-/g, "").trim();

        if (!/^010\d{8}$/.test(phone)) {
            showToast("전화번호를 정확히 입력해주세요. (예: 01012345678)");
            return;
        }

        const email = `${phone}@yoga.local`;
        const password = document.getElementById("password").value;

        try {
            const userCredential = await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

            await setDoc(
                doc(db, "users", userCredential.user.uid),
                {
                    name: name,
                    phone: phone,
                    email: email,
                    role: "member",
                    ticketCount: 0,
                    createdAt: new Date()
                }
            );

            showToast("🎉 회원가입이 완료되었습니다.");
            
            setTimeout(() => {
                window.location.href = "index.html";
            }, 1000);

        } catch (error) {
            switch (error.code) {
                case "auth/email-already-in-use":
                    showToast("이미 가입된 전화번호입니다.");
                    break;
                case "auth/weak-password":
                    showToast("비밀번호는 6자 이상이어야 합니다.");
                    break;
                case "auth/invalid-email":
                    showToast("전화번호 형식이 올바르지 않습니다.");
                    break;
                default:
                    console.log(error);
                    showToast("회원가입에 실패했습니다.");
            }
        }
    });
}


// =================
// 로그인
// ================= 
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const phone = document.getElementById("phone").value.replace(/-/g, "").trim();
        const email = `${phone}@yoga.local`;
        const password = document.getElementById("password").value;

        try {
            await signInWithEmailAndPassword(auth, email, password);
            showToast("✅ 로그인 되었습니다.");
            
            setTimeout(() => {
                location.href = "index.html";
            }, 1000);

        } catch (error) {
            if (error.code === "auth/invalid-credential") {
                showToast("전화번호 또는 비밀번호가 올바르지 않습니다.");
            } else {
                console.log(error);
                showToast("로그인에 실패했습니다.");
            }
        }
    });
}


// =================
// 로그아웃
// =================
const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
    logoutBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        await signOut(auth);
        showToast("로그아웃 되었습니다.");
        
        setTimeout(() => {
            location.href = "index.html";
        }, 1000);
    });
}


// =================
// 로그인 상태 확인 & 프로필/잔여횟수/메뉴 UI 연동
// =================
onAuthStateChanged(auth, async (user) => {
    const userInfo = document.getElementById("userInfo");
    const guestMenu = document.getElementById("guestMenu");
    const memberMenu = document.getElementById("memberMenu");

    // reservation.html / mypage.html 등 프로필 카드 요소
    const myUserNameEl = document.getElementById("myUserName");
    const myTicketCountEl = document.getElementById("myTicketCount");

    // 관리자 전용 메뉴 일괄 선택
    const adminOnlyElements = document.querySelectorAll(".admin-only");

    if (user) {
        console.log("로그인 UID:", user.uid);

        let userName = user.email;
        let role = "member";
        let ticketCount = 0;

        try {
            let userData = null;

            // 1. user.uid 문서 조회
            const userRef = doc(db, "users", user.uid);
            const userDoc = await getDoc(userRef);

            if (userDoc.exists()) {
                userData = userDoc.data();
            } else {
                // 2. 만약 UID 문서가 없으면 전화번호(이메일 앞자리) ID 문서 조회 시도
                const phone = user.email ? user.email.split("@")[0] : "";
                if (phone) {
                    const phoneRef = doc(db, "users", phone);
                    const phoneDoc = await getDoc(phoneRef);
                    if (phoneDoc.exists()) {
                        userData = phoneDoc.data();
                    }
                }
            }

            if (userData) {
                userName = userData.name || "회원";
                role = userData.role || "member";

                // 📌 핵심 수정: updateDoc(0) 덮어쓰기 로직 제거!
                // ticketCount, remainingCount 중 존재하는 필드값을 안전하게 가져옵니다.
                ticketCount = userData.ticketCount ?? userData.remainingCount ?? 0;

                console.log("Firestore 이름:", userName, "권한:", role, "잔여 횟수:", ticketCount);
            }
        } catch (error) {
            console.log("사용자 정보 불러오기 실패", error);
        }

        // 1. 게스트/회원 메뉴 스위칭
        if (guestMenu) guestMenu.style.display = "none";
        if (memberMenu) memberMenu.style.display = "flex";

        // 2. 사용자 정보 표시
        if (userInfo) {
            userInfo.style.display = "inline";
            userInfo.innerHTML = `👋 ${userName}님`;
        }
        if (myUserNameEl) myUserNameEl.innerText = `${userName} 님`;
        if (myTicketCountEl) myTicketCountEl.innerText = `${ticketCount} 회`;

        // 3. 관리자 전용 메뉴 표시 제어
        if (role === "admin") {
            adminOnlyElements.forEach(el => el.style.display = "inline-block");
        } else {
            adminOnlyElements.forEach(el => el.style.display = "none");
        }

    } else {
        // 비로그인 상태일 때 초기화
        if (guestMenu) guestMenu.style.display = "flex";
        if (memberMenu) memberMenu.style.display = "none";

        if (userInfo) userInfo.style.display = "none";
        if (myUserNameEl) myUserNameEl.innerText = "- 님";
        if (myTicketCountEl) myTicketCountEl.innerText = "- 회";

        adminOnlyElements.forEach(el => el.style.display = "none");
    }
});


//관리자 대리 예약
// 관리자 대리 예약용 스케줄 (필요시 weeklySchedule / specialSchedule에 맞춰 수정)
const ADMIN_WEEKLY_SCHEDULE = {
    0: [],
    1: ["10:00 힐링빈야사", "18:00 힐링빈야사", "19:30 힐링반야사"],
    2: ["14:00 교정하타", "17:30 교정하타", "19:00 교정하타", "20:30 교정하타"],
    3: ["10:00 교정하타", "18:00 교정하타", "19:30 교정하타"],
    4: ["14:00 힐링빈야사", "17:30 힐링빈야사", "19:00 힐링빈야사", "20:30 힐링빈야사"],
    5: ["10:00 힐링빈야사", "18:00 힐링빈야사", "19:30 힐링빈야사"],
    6: []
};

const ADMIN_SPECIAL_SCHEDULE = {
    "2026-12-05": ["10:30"],
    "2026-12-19": ["10:30"]
};

function getAdminScheduleForDate(dateStr) {
    if (!dateStr) return [];
    if (Object.prototype.hasOwnProperty.call(ADMIN_SPECIAL_SCHEDULE, dateStr)) {
        return ADMIN_SPECIAL_SCHEDULE[dateStr];
    }
    const [y, m, d] = dateStr.split("-").map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();
    return ADMIN_WEEKLY_SCHEDULE[dayOfWeek] || [];
}

function populateAdminTimeOptions(dateStr) {
    const timeSelect = document.getElementById("admin-res-time");
    if (!timeSelect) return;

    const slots = getAdminScheduleForDate(dateStr);
    timeSelect.innerHTML = `<option value="">시간 선택</option>`;

    slots.forEach((slot) => {
        const opt = document.createElement("option");
        opt.value = slot;
        opt.textContent = slot;
        timeSelect.appendChild(opt);
    });
}

// showMemberDetail(id, user) 내부 마지막 부분에 아래 초기화 호출 추가:
// const adminDateInput = document.getElementById("admin-res-date");
// if (adminDateInput) {
//     const defaultDate = new Date().toISOString().split("T")[0];
//     adminDateInput.value = defaultDate;
//     populateAdminTimeOptions(defaultDate);
// }

document.getElementById("admin-res-date")?.addEventListener("change", (e) => {
    populateAdminTimeOptions(e.target.value);
});

let isAdminBooking = false;

window.adminCreateReservation = async () => {
    if (isAdminBooking) return;
    if (!activeUserId) return alert("먼저 회원을 선택해 주세요.");

    const date = document.getElementById("admin-res-date")?.value;
    const time = document.getElementById("admin-res-time")?.value;

    if (!date) return alert("예약 날짜를 선택해 주세요.");
    if (!time) return alert("예약 시간을 선택해 주세요.");

    const btn = document.getElementById("admin-res-btn");

    try {
        isAdminBooking = true;
        if (btn) {
            btn.disabled = true;
            btn.innerText = "등록 중...";
        }

        const userDocRef = doc(db, "users", activeUserId);
        const userSnapCheck = await getDoc(userDocRef);
        if (!userSnapCheck.exists()) {
            return alert("선택된 회원 문서를 찾을 수 없습니다.");
        }
        const memberData = userSnapCheck.data();
        const memberName = memberData.name || "회원";
        const memberUid = memberData.uid || activeUserId;

        // 중복 예약 확인 (uid 또는 name 기준)
        const dupSnap = await getDocs(
            query(
                collection(db, "reservations"),
                where("date", "==", date),
                where("time", "==", time)
            )
        );

        const alreadyReserved = dupSnap.docs.some((d) => {
            const r = d.data();
            return r.uid === memberUid || r.userId === activeUserId || (r.name && r.name === memberName);
        });

        if (alreadyReserved) {
            return alert("⚠️ 해당 회원은 이미 이 날짜와 시간에 예약되어 있습니다.");
        }

        // 정원(10명) 확인
        if (dupSnap.size >= 10) {
            return alert("⚠️ 해당 시간대는 정원(10명)이 가득 찼습니다.");
        }

        await runTransaction(db, async (transaction) => {
            const uSnap = await transaction.get(userDocRef);
            if (!uSnap.exists()) throw new Error("USER_NOT_FOUND");

            const uData = uSnap.data();
            const remCount = Number(
                uData.remainingCount ?? uData.ticketCount ?? uData.remCount ?? 0
            );
            const usedCount = Number(uData.usedCount ?? 0);

            if (remCount <= 0) {
                throw new Error("NO_TICKETS");
            }

            const newResRef = doc(collection(db, "reservations"));
            transaction.set(newResRef, {
                uid: memberUid,
                userId: activeUserId,
                name: memberName,
                date,
                time,
                bookedByAdmin: true,
                createdAt: serverTimestamp()
            });

            const nextCount = remCount - 1;
            transaction.update(userDocRef, {
                remainingCount: nextCount,
                ticketCount: nextCount,
                remCount: nextCount,
                usedCount: usedCount + 1
            });
        });

        alert(`🎉 ${memberName} 회원님의 ${date} (${time}) 대리 예약이 완료되었습니다.`);
        await loadUserReservations(activeUserId, memberName);
    } catch (err) {
        if (err.message === "NO_TICKETS") {
            alert("⚠️ 해당 회원의 잔여 이용권 횟수가 부족합니다.");
        } else {
            console.error("관리자 대리 예약 오류:", err);
            alert("대리 예약 실패: " + err.message);
        }
    } finally {
        isAdminBooking = false;
        if (btn) {
            btn.disabled = false;
            btn.innerText = "대리 예약 등록";
        }
    }
};

// 예약 목록 행에 취소 버튼을 넣고 싶을 때 호출할 수 있는 취소 함수
window.adminCancelReservation = async (resId, memberName) => {
    if (!activeUserId || !resId) return;
    if (!confirm("이 예약을 취소하고 이용권 1회를 복구하시겠습니까?")) return;

    const resRef = doc(db, "reservations", resId);
    const userRef = doc(db, "users", activeUserId);

    try {
        await runTransaction(db, async (transaction) => {
            const [resSnap, userSnap] = await Promise.all([
                transaction.get(resRef),
                transaction.get(userRef)
            ]);
            if (!resSnap.exists()) throw new Error("NOT_FOUND");

            transaction.delete(resRef);

            if (userSnap.exists()) {
                const uData = userSnap.data();
                const remCount = Number(
                    uData.remainingCount ?? uData.ticketCount ?? uData.remCount ?? 0
                );
                const usedCount = Number(uData.usedCount ?? 0);
                const restored = remCount + 1;

                transaction.update(userRef, {
                    remainingCount: restored,
                    ticketCount: restored,
                    remCount: restored,
                    usedCount: Math.max(0, usedCount - 1)
                });
            }
        });

        alert("예약이 취소되고 이용권 1회가 복구되었습니다.");
        await loadUserReservations(activeUserId, memberName);
    } catch (err) {
        if (err.message === "NOT_FOUND") {
            alert("이미 취소되었거나 존재하지 않는 예약입니다.");
        } else {
            alert("예약 취소 실패: " + err.message);
        }
    }
};
