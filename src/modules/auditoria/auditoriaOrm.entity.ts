import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ schema: 'seguridad', name: 'AuditoriaSeguridad' })
export class AuditoriaOrmEntity {
  @PrimaryGeneratedColumn('increment', {
    name: 'id_auditoria',
    type: 'bigint',
  })
  id!: string;

  @Column({ name: 'fecha_evento', type: 'timestamptz', default: () => 'now()' })
  fechaEvento!: Date;

  @Column({ name: 'actor_id', type: 'int', nullable: true })
  actorId!: number | null;

  @Column({
    name: 'actor_username',
    type: 'varchar',
    length: 150,
    nullable: true,
  })
  actorUsername!: string | null;

  @Column({ name: 'actor_rol_id', type: 'int', nullable: true })
  actorRolId!: number | null;

  @Column({ name: 'accion', type: 'varchar', length: 100 })
  accion!: string;

  @Column({ name: 'metodo_http', type: 'varchar', length: 10 })
  metodoHttp!: string;

  @Column({ name: 'ruta', type: 'varchar', length: 255 })
  ruta!: string;

  @Column({ name: 'codigo_http', type: 'int' })
  codigoHttp!: number;

  @Column({ name: 'ip_origen', type: 'varchar', length: 64, nullable: true })
  ipOrigen!: string | null;

  @Column({ name: 'detalle', type: 'jsonb', nullable: true })
  detalle!: Record<string, unknown> | null;

  @Column({ name: 'hash_previo', type: 'char', length: 64 })
  hashPrevio!: string;

  @Column({ name: 'hash_evento', type: 'char', length: 64 })
  hashEvento!: string;
}
