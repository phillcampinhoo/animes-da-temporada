// ===== Configuração do banco de dados (Firebase) =====
// Estes dados não são secretos: quem protege as informações são as regras do Firestore e o login.
// adminEmail precisa ser o mesmo e-mail que está nas regras do Firestore.
window.CHAMADA_CONFIG = {
  adminEmail: "phillcampinho@gmail.com",
  escola: "EMEF. \"DR. SIDNEY SCAFF\"",
  anoInicial: 2027, // anos anteriores não contam na chamada nem nos relatórios
  firebase: {
    apiKey: "AIzaSyB4SRsG3KNSSkiun9CZ6GCblLfDR_xhPhM",
    authDomain: "chamada-29c9a.firebaseapp.com",
    projectId: "chamada-29c9a",
    storageBucket: "chamada-29c9a.firebasestorage.app",
    messagingSenderId: "308131384596",
    appId: "1:308131384596:web:b0a85c0593ab4eb6460601"
  }
};
