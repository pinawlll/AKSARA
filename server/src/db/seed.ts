import bcrypt from 'bcrypt';
import { Client } from 'pg';

/**
 * Seed data demo Aksara. Semua identitas fiktif.
 *
 * ID deterministik dipakai agar seed dapat dijalankan ulang tanpa menggandakan
 * data: pada mode tanpa reset, baris demo dihapus berdasarkan ID tetap lalu
 * dimasukkan kembali dalam satu transaksi.
 *
 * Password hanya disimpan sebagai hash bcrypt; nilai teksnya hanya untuk demo
 * lokal dan didokumentasikan di README.
 */
export const demoData = {
  passwords: {
    kaprodi: 'Kaprodi#2026',
    student: 'Mahasiswa#2026',
  },
  kaprodi: {
    id: '00000000-0000-4000-8000-000000000001',
    identifier: 'kaprodi',
    name: 'Ratna Kusumawardhani',
  },
  allocatedStudents: [
    { id: '00000000-0000-4000-8000-000000000101', identifier: '2210001', name: 'Alya Prameswari' },
    { id: '00000000-0000-4000-8000-000000000102', identifier: '2210002', name: 'Bagas Nugroho' },
    { id: '00000000-0000-4000-8000-000000000103', identifier: '2210003', name: 'Citra Maharani' },
    { id: '00000000-0000-4000-8000-000000000104', identifier: '2210004', name: 'Dimas Saputra' },
  ],
  candidateStudents: [
    { id: '00000000-0000-4000-8000-000000000201', identifier: '2210101', name: 'Elang Firmansyah' },
    { id: '00000000-0000-4000-8000-000000000202', identifier: '2210102', name: 'Farah Nadia' },
    { id: '00000000-0000-4000-8000-000000000203', identifier: '2210103', name: 'Galih Pratama' },
  ],
  lecturers: {
    a: {
      id: '00000000-0000-4000-8000-000000001001',
      lecturerCode: 'DSN-A',
      name: 'Dr. Anindita Larasati, M.Kom.',
      capacity: 5,
    },
    b: {
      id: '00000000-0000-4000-8000-000000001002',
      lecturerCode: 'DSN-B',
      name: 'Budi Santoso, M.T.',
      capacity: 3,
    },
    c: {
      id: '00000000-0000-4000-8000-000000001003',
      lecturerCode: 'DSN-C',
      name: 'Citra Dewi, Ph.D.',
      capacity: 0,
    },
  },
  approvedApplications: [
    {
      id: '00000000-0000-4000-8000-000000002101',
      allocationId: '00000000-0000-4000-8000-000000003101',
      studentIndex: 0,
      slotNo: 1,
      title: 'Analisis Kualitas Layanan Akademik Menggunakan Metode Servqual',
      summary:
        'Penelitian ini mengukur kesenjangan harapan dan persepsi mahasiswa terhadap layanan akademik menggunakan lima dimensi Servqual.',
    },
    {
      id: '00000000-0000-4000-8000-000000002102',
      allocationId: '00000000-0000-4000-8000-000000003102',
      studentIndex: 1,
      slotNo: 2,
      title: 'Sistem Rekomendasi Mata Kuliah Berbasis Collaborative Filtering',
      summary:
        'Sistem merekomendasikan mata kuliah pilihan berdasarkan kemiripan pola pengambilan mata kuliah antar mahasiswa pada data historis.',
    },
    {
      id: '00000000-0000-4000-8000-000000002103',
      allocationId: '00000000-0000-4000-8000-000000003103',
      studentIndex: 2,
      slotNo: 3,
      title: 'Deteksi Dini Penyakit Daun Padi dengan Convolutional Neural Network',
      summary:
        'Model klasifikasi citra dilatih untuk mengenali gejala penyakit daun padi agar petani dapat melakukan penanganan lebih cepat.',
    },
    {
      id: '00000000-0000-4000-8000-000000002104',
      allocationId: '00000000-0000-4000-8000-000000003104',
      studentIndex: 3,
      slotNo: 4,
      title: 'Optimasi Rute Distribusi Barang Menggunakan Algoritma Genetika',
      summary:
        'Penelitian membandingkan algoritma genetika dengan metode heuristik sederhana dalam meminimalkan jarak tempuh distribusi barang.',
    },
  ],
  pendingApplications: [
    {
      id: '00000000-0000-4000-8000-000000002201',
      studentIndex: 0,
      title: 'Pengembangan Chatbot Layanan Akademik Berbasis Natural Language Processing',
      summary:
        'Chatbot dirancang untuk menjawab pertanyaan akademik yang sering muncul dengan pendekatan klasifikasi intent dan pencarian jawaban.',
    },
    {
      id: '00000000-0000-4000-8000-000000002202',
      studentIndex: 1,
      title: 'Sistem Monitoring Kualitas Air Sungai Berbasis Internet of Things',
      summary:
        'Perangkat sensor mengukur parameter kualitas air dan mengirimkan data secara berkala ke dasbor pemantauan berbasis web.',
    },
    {
      id: '00000000-0000-4000-8000-000000002203',
      studentIndex: 2,
      title: 'Visualisasi Data Kemiskinan untuk Perencanaan Kebijakan Daerah',
      summary:
        'Data kemiskinan diolah menjadi visualisasi interaktif untuk membantu perencanaan program bantuan pada tingkat kecamatan.',
    },
  ],
} as const;

export interface SeedOptions {
  /** Hanya diizinkan pada database test; menghapus seluruh data domain. */
  readonly reset?: boolean;
}

export interface SeedResult {
  readonly users: number;
  readonly lecturers: number;
  readonly lecturerSlots: number;
  readonly applications: number;
  readonly allocations: number;
}

const allStudents = [...demoData.allocatedStudents, ...demoData.candidateStudents];
const allLecturers = [demoData.lecturers.a, demoData.lecturers.b, demoData.lecturers.c];

/**
 * Mengisi data demo. Pada mode `reset`, seluruh tabel domain dikosongkan lebih
 * dulu; mode ini menolak database yang namanya tidak berakhiran `_test`.
 */
export async function seed(
  connectionString: string,
  options: SeedOptions = {},
): Promise<SeedResult> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed demo ditolak pada NODE_ENV=production.');
  }

  const passwordHashKaprodi = await bcrypt.hash(demoData.passwords.kaprodi, 12);
  const passwordHashStudent = await bcrypt.hash(demoData.passwords.student, 12);

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5000,
    statement_timeout: 30_000,
  });
  await client.connect();

  try {
    const database = await client.query<{ name: string }>('select current_database() as name');
    const databaseName = database.rows[0]?.name ?? '';

    if (options.reset === true && !databaseName.toLowerCase().endsWith('_test')) {
      throw new Error(
        `Reset ditolak: database "${databaseName}" bukan database test (nama harus berakhiran "_test").`,
      );
    }

    await client.query('begin');
    try {
      if (options.reset === true) {
        await client.query(
          'truncate table allocations, applications, lecturer_slots, lecturers, users',
        );
      } else {
        // Hapus hanya baris demo berdasarkan ID tetap, menjaga data lain.
        const userIds = [demoData.kaprodi.id, ...allStudents.map((student) => student.id)];
        const applicationIds = [
          ...demoData.approvedApplications.map((application) => application.id),
          ...demoData.pendingApplications.map((application) => application.id),
        ];
        const allocationIds = demoData.approvedApplications.map(
          (application) => application.allocationId,
        );

        await client.query('delete from allocations where id = any($1::uuid[])', [allocationIds]);
        await client.query('delete from applications where id = any($1::uuid[])', [applicationIds]);
        await client.query('delete from lecturer_slots where lecturer_id = any($1::uuid[])', [
          allLecturers.map((lecturer) => lecturer.id),
        ]);
        await client.query('delete from lecturers where id = any($1::uuid[])', [
          allLecturers.map((lecturer) => lecturer.id),
        ]);
        await client.query('delete from users where id = any($1::uuid[])', [userIds]);
      }

      await client.query(
        `insert into users (id, identifier, name, password_hash, role)
         values ($1, $2, $3, $4, 'KAPRODI')`,
        [
          demoData.kaprodi.id,
          demoData.kaprodi.identifier,
          demoData.kaprodi.name,
          passwordHashKaprodi,
        ],
      );

      for (const student of allStudents) {
        await client.query(
          `insert into users (id, identifier, name, password_hash, role)
           values ($1, $2, $3, $4, 'STUDENT')`,
          [student.id, student.identifier, student.name, passwordHashStudent],
        );
      }

      let lecturerSlots = 0;
      for (const lecturer of allLecturers) {
        await client.query(`insert into lecturers (id, lecturer_code, name) values ($1, $2, $3)`, [
          lecturer.id,
          lecturer.lecturerCode,
          lecturer.name,
        ]);
        for (let slotNo = 1; slotNo <= lecturer.capacity; slotNo += 1) {
          await client.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, $2)`, [
            lecturer.id,
            slotNo,
          ]);
          lecturerSlots += 1;
        }
      }

      for (const application of demoData.approvedApplications) {
        const student = demoData.allocatedStudents[application.studentIndex];
        if (!student) {
          throw new Error(`Fixture mahasiswa alokasi #${application.studentIndex} tidak ada.`);
        }

        await client.query(
          `insert into applications (id, student_id, lecturer_id, title, proposal_summary)
           values ($1, $2, $3, $4, $5)`,
          [
            application.id,
            student.id,
            demoData.lecturers.a.id,
            application.title,
            application.summary,
          ],
        );
        await client.query(
          `insert into allocations
             (id, application_id, student_id, lecturer_id, slot_no, approved_by)
           values ($1, $2, $3, $4, $5, $6)`,
          [
            application.allocationId,
            application.id,
            student.id,
            demoData.lecturers.a.id,
            application.slotNo,
            demoData.kaprodi.id,
          ],
        );
      }

      for (const application of demoData.pendingApplications) {
        const student = demoData.candidateStudents[application.studentIndex];
        if (!student) {
          throw new Error(`Fixture mahasiswa pending #${application.studentIndex} tidak ada.`);
        }

        await client.query(
          `insert into applications (id, student_id, lecturer_id, title, proposal_summary)
           values ($1, $2, $3, $4, $5)`,
          [
            application.id,
            student.id,
            demoData.lecturers.a.id,
            application.title,
            application.summary,
          ],
        );
      }

      await client.query('commit');

      return {
        users: 1 + allStudents.length,
        lecturers: allLecturers.length,
        lecturerSlots,
        applications: demoData.approvedApplications.length + demoData.pendingApplications.length,
        allocations: demoData.approvedApplications.length,
      };
    } catch (error) {
      await client.query('rollback');
      throw error;
    }
  } finally {
    await client.end();
  }
}
