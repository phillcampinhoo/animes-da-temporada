// ===== Configuração do banco de dados (Firebase) =====
// 1) Cole aqui os dados do seu app da Web do Firebase (Configurações do projeto → Seus apps → firebaseConfig).
// 2) Coloque em adminEmail o SEU e-mail — o mesmo que está nas regras do Firestore.
// Estes dados não são secretos: quem protege as informações são as regras do Firestore e o login.
// Se apiKey ficar vazio, o app funciona sem banco de dados, salvando só no aparelho.
window.CHAMADA_CONFIG = {
  adminEmail: "phillcampinho@gmail.com",
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  }
};
