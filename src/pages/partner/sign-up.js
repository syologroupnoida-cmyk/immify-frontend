export async function getServerSideProps() {
    return { redirect: { destination: '/agent/sign-up', permanent: false } };
}

export default function RedirectPage() {
    return null;
}
