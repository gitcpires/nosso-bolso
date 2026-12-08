// Nosso Bolso — configuracao unica do Firebase.
// Antes, esta configuracao estava copiada em script.js, index.html e admin.html.
// Agora ela vive so aqui. Carregue este arquivo depois dos SDKs do Firebase
// e antes de qualquer codigo que use auth/db.
// A chave da API e publica por natureza em apps web do Firebase; o que protege
// os dados sao as regras do Firestore, no Firebase Console.
const firebaseConfig = {
  apiKey: "AIzaSyDMR6Aq9KoDGPkZLZueBgIo7AhNx5Gj08Q",
  authDomain: "nosso-bolso-c8d29.firebaseapp.com",
  projectId: "nosso-bolso-c8d29",
  storageBucket: "nosso-bolso-c8d29.firebasestorage.app",
  messagingSenderId: "812166717623",
  appId: "1:812166717623:web:ba3a4c0db18484be47ad32"
};
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
